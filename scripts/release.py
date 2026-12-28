"""Build or verify a local release candidate. No publication commands."""

import argparse
import hashlib
import json
import os
import re
import shutil
import stat
import struct
import subprocess
import sys
import tarfile
import tempfile
import tomllib
from email.parser import BytesParser
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, BadZipFile, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EXTENSION = "playwright-pom-generator"
EXTENSION_FILES = {
    "app.css",
    "app.html",
    "app.js",
    "background.js",
    "content.js",
    "sidepanel.js",
    "manifest.json",
    "recorder.js",
    "sidepanel.html",
    "style.css",
}
ICON_SIZES = (16, 32, 48, 128)
EXTENSION_FILES.update(f"icon{size}.png" for size in ICON_SIZES)
MAX_ZIP = 2 * 1024 * 1024
MANIFEST = "release-manifest.json"
SUMS = "SHA256SUMS"
SBOMS = ("extension.cdx.json", "companion.cdx.json")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def run(*args, capture=False, env=None):
    return subprocess.run(
        args,
        cwd=ROOT,
        check=True,
        stdout=subprocess.PIPE if capture else None,
        env=env,
        timeout=300,
    ).stdout


def git(*args):
    return run("git", *args, capture=True).decode().strip()


def write_json(path, value):
    path.write_bytes((json.dumps(value, indent=2, sort_keys=True) + "\n").encode())


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def safe_member(name):
    path = PurePosixPath(name)
    return (
        bool(path.parts)
        and not path.is_absolute()
        and ".." not in path.parts
        and "\\" not in name
        and ":" not in name
        and path.as_posix() == name.rstrip("/")
    )


def extension_contents(archive, version, candidate):
    with ZipFile(archive) as package:
        require(archive.stat().st_size <= MAX_ZIP, "Extension ZIP exceeds 2 MiB.")
        members = package.infolist()
        require(
            len(members) == len(EXTENSION_FILES)
            and set(package.namelist()) == EXTENSION_FILES,
            "Extension ZIP does not match the production file allowlist.",
        )
        require(
            sum(member.file_size for member in members) <= MAX_ZIP
            and package.testzip() is None,
            "Extension ZIP failed content validation.",
        )
        manifest = json.loads(package.read("manifest.json"))
        require(
            manifest["manifest_version"] == 3
            and manifest["version"] == version
            and manifest["version_name"] == f"{version} Release Candidate {candidate}"
            and manifest["minimum_chrome_version"] == "116",
            "Extension manifest version or browser target is invalid.",
        )
        require(
            set(manifest)
            == {
                "manifest_version",
                "name",
                "version",
                "version_name",
                "minimum_chrome_version",
                "description",
                "icons",
                "permissions",
                "optional_permissions",
                "optional_host_permissions",
                "action",
                "background",
                "side_panel",
            },
            "Unexpected manifest capability or metadata.",
        )
        require(
            manifest["background"] == {"service_worker": "background.js"}
            and manifest["side_panel"] == {"default_path": "sidepanel.html"},
            "Invalid extension entrypoint.",
        )
        require(
            set(manifest["permissions"])
            == {
                "activeTab",
                "scripting",
                "sidePanel",
                "tabs",
                "storage",
                "unlimitedStorage",
            }
            and manifest["optional_permissions"] == ["webNavigation"]
            and set(manifest["optional_host_permissions"])
            == {"http://*/*", "https://*/*"},
            "Extension permission changes require a packaging review.",
        )
        require(
            manifest["icons"] == {str(size): f"icon{size}.png" for size in ICON_SIZES},
            "Unexpected icons.",
        )
        for size in ICON_SIZES:
            header = package.read(f"icon{size}.png")[:24]
            require(
                header[:8] == b"\x89PNG\r\n\x1a\n"
                and struct.unpack(">II", header[16:]) == (size, size),
                f"Invalid {size}px PNG icon.",
            )
        for member in members:
            require(
                stat.S_IFMT(member.external_attr >> 16) in (0, stat.S_IFREG),
                "Unsafe ZIP member type.",
            )


def companion_contents(wheel, sdist, version):
    metadata_suffix = f"pom_validator-{version}.dist-info/METADATA"
    with ZipFile(wheel) as package:
        require(
            len(package.infolist()) <= 1000
            and len(set(package.namelist())) == len(package.namelist())
            and sum(item.file_size for item in package.infolist()) <= MAX_ZIP
            and all(
                safe_member(item.filename)
                and stat.S_IFMT(item.external_attr >> 16) in (0, stat.S_IFREG)
                for item in package.infolist()
            ),
            "Unsafe wheel member.",
        )
        require(
            package.testzip() is None and "pom_validator/cli.py" in package.namelist(),
            "Invalid companion wheel.",
        )
        metadata = BytesParser().parsebytes(package.read(metadata_suffix))
        require(
            metadata["Name"] == "pom-validator"
            and metadata["Version"] == version
            and metadata["Requires-Python"] == ">=3.11"
            and "playwright==1.65.2" in metadata.get_all("Requires-Dist", []),
            "Unexpected wheel metadata.",
        )
    with tarfile.open(sdist, "r|gz") as package:
        prefix = f"pom_validator-{version}/"
        names = set()
        size = 0
        for member in package:
            size += member.size
            require(
                len(names) < 1000
                and size <= MAX_ZIP
                and member.name not in names
                and safe_member(member.name)
                and (member.isdir() or member.isfile()),
                "Unsafe sdist member.",
            )
            require(
                member.name == prefix[:-1] or member.name.startswith(prefix),
                "Invalid sdist root.",
            )
            names.add(member.name)
        require(
            {prefix + "pyproject.toml", prefix + "src/pom_validator/cli.py"} <= names,
            "Incomplete sdist.",
        )


def artifact_names(version, candidate):
    rc = f"{version}rc{candidate}"
    return (
        f"{EXTENSION}-chrome-{version}-rc{candidate}.zip",
        f"pom_validator-{rc}-py3-none-any.whl",
        f"pom_validator-{rc}.tar.gz",
    )


def verify(directory, expected_commit=None):
    entries = list(directory.iterdir())
    require(
        len(entries) == 10
        and all(
            path.is_file()
            and not path.is_symlink()
            and 0 < path.stat().st_size <= MAX_ZIP
            for path in entries
        ),
        "Unsafe or incomplete release directory.",
    )
    manifest = json.loads((directory / MANIFEST).read_bytes())
    version, candidate = manifest["productVersion"], manifest["releaseCandidate"]
    require(
        manifest["schemaVersion"] == 1
        and re.fullmatch(r"\d+\.\d+\.\d+", version)
        and type(candidate) is int
        and 0 < candidate <= 999,
        "Invalid release manifest version.",
    )
    require(
        re.fullmatch(r"[0-9a-f]{40}", manifest["sourceCommit"])
        and (expected_commit is None or manifest["sourceCommit"] == expected_commit),
        "Source commit mismatch.",
    )
    zip_name, wheel_name, sdist_name = artifact_names(version, candidate)
    expected = {
        zip_name,
        wheel_name,
        sdist_name,
        *SBOMS,
        "THIRD_PARTY_NOTICES.md",
        "RELEASE_NOTES.md",
        "installation.md",
    }
    files = {path.name for path in entries}
    require(
        files == expected | {MANIFEST, SUMS},
        "Release file inventory is incomplete or has unexpected entries.",
    )
    require(
        manifest["companionVersion"] == f"{version}rc{candidate}"
        and manifest["protocol"] == 1
        and manifest["sboms"] == dict(zip(("extension", "companion"), SBOMS)),
        "Invalid compatibility metadata.",
    )
    artifacts = manifest["artifacts"]
    require(
        len(artifacts) == len(expected)
        and {item["name"] for item in artifacts} == expected,
        "Invalid artifact inventory.",
    )
    for item in artifacts:
        path = directory / item["name"]
        require(
            path.stat().st_size == item["bytes"] and digest(path) == item["sha256"],
            f"Invalid artifact {path.name}.",
        )
    summed = "".join(
        f"{digest(directory / name)}  {name}\n"
        for name in sorted(expected | {MANIFEST})
    )
    require(
        (directory / SUMS).read_bytes() == summed.encode(),
        "Checksum inventory mismatch.",
    )
    extension_contents(directory / zip_name, version, candidate)
    companion_contents(
        directory / wheel_name, directory / sdist_name, f"{version}rc{candidate}"
    )
    for name, root_name, root_version in zip(
        SBOMS, (EXTENSION, "pom-validator"), (version, f"{version}rc{candidate}")
    ):
        sbom = json.loads((directory / name).read_bytes())
        root = sbom["metadata"]["component"]
        require(
            sbom["bomFormat"] == "CycloneDX"
            and root["name"] == root_name
            and root["version"] == root_version
            and sbom["components"]
            and all(item["name"] and item["version"] for item in sbom["components"]),
            f"Invalid SBOM for {root_name}.",
        )
    return directory / zip_name


def create_extension(out):
    npm = "npm.cmd" if os.name == "nt" else "npm"
    run(npm, "run", "build")
    with ZipFile(out, "w") as package:
        for name in sorted(EXTENSION_FILES):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            package.writestr(
                info,
                (ROOT / "dist" / name).read_bytes(),
                compress_type=ZIP_DEFLATED,
                compresslevel=9,
            )
    sbom = json.loads(
        run(npm, "sbom", "--omit=dev", "--sbom-format=cyclonedx", capture=True)
    )
    sbom.pop("serialNumber", None)
    sbom["metadata"].pop("timestamp", None)
    return sbom


def smoke_companion(wheel, version, environment):
    run(sys.executable, "-m", "venv", str(environment))
    scripts = environment / ("Scripts" if os.name == "nt" else "bin")
    python = scripts / ("python.exe" if os.name == "nt" else "python")
    report = environment / "install.json"
    run(
        str(python),
        "-m",
        "pip",
        "install",
        "--only-binary=:all:",
        "--report",
        str(report),
        "-c",
        "companion/constraints.txt",
        str(wheel),
    )
    run(str(python), "-m", "pip", "check")
    run(str(python), "-m", "pom_validator.cli", "--help")
    root = {"type": "application", "name": "pom-validator", "version": version}
    components = []
    for item in json.loads(report.read_bytes())["install"]:
        metadata = item["metadata"]
        if metadata["name"] == "pom-validator":
            require(metadata["version"] == version, "Installed wheel version mismatch.")
            continue
        name = metadata["name"].lower().replace("_", "-")
        component = {
            "type": "library",
            "name": name,
            "version": metadata["version"],
            "purl": f"pkg:pypi/{name}@{metadata['version']}",
        }
        hashes = item["download_info"].get("archive_info", {}).get("hashes", {})
        if "sha256" in hashes:
            component["hashes"] = [{"alg": "SHA-256", "content": hashes["sha256"]}]
        if metadata.get("license_expression"):
            component["licenses"] = [{"expression": metadata["license_expression"]}]
        components.append(component)
    notices = json.loads(
        run(
            str(python),
            "-c",
            """
import importlib.metadata as md
import json
def licenses(name):
    package = md.distribution(name)
    return {str(file): file.locate().read_text(encoding="utf-8", errors="replace")
            for file in package.files or []
            if file.name.upper().startswith(("LICENSE", "NOTICE", "COPYING")) and file.locate().is_file()}
import sys
print(json.dumps({name: licenses(name) for name in sys.argv[1:]}))
""",
            *(item["name"] for item in components),
            capture=True,
        )
    )
    return {
        "bomFormat": "CycloneDX",
        "specVersion": "1.6",
        "version": 1,
        "metadata": {"component": root},
        "components": sorted(components, key=lambda item: item["name"]),
    }, notices


def write_notices(path, extension_sbom, python_notices):
    sections = [
        "# Third-party notices",
        "",
        "Bundled extension libraries and companion runtime dependencies.",
    ]
    for item in extension_sbom["components"]:
        name = item["name"]
        package = ROOT / "node_modules" / name
        require(
            package.resolve().is_relative_to(ROOT / "node_modules"),
            "Unexpected npm component path.",
        )
        python_notices[f"npm {name} {item['version']}"] = {
            license_file.name: license_file.read_text(
                encoding="utf-8", errors="replace"
            )
            for license_file in sorted(package.iterdir())
            if license_file.is_file()
            and license_file.name.upper().startswith(("LICENSE", "NOTICE", "COPYING"))
        }
    for name, licenses in sorted(python_notices.items()):
        sections.extend(["", "## " + name, ""])
        if not licenses:
            sections.append(
                "No license text found in the installed distribution. Review before release."
            )
        for filename, content in sorted(licenses.items()):
            sections.extend(
                [filename, "", *(("    " + line) for line in content.splitlines()), ""]
            )
    path.write_bytes(("\n".join(sections) + "\n").encode())


def prepare(candidate):
    require(
        not git("status", "--porcelain"),
        "Commit or stash source changes before creating release artifacts.",
    )
    commit = git("rev-parse", "HEAD")
    version = json.loads((ROOT / "package.json").read_bytes())["version"]
    require(
        re.fullmatch(r"\d+\.\d+\.\d+", version) and 0 < candidate <= 999,
        "Invalid release candidate.",
    )
    rc = f"{version}rc{candidate}"
    companion = tomllib.loads(
        (ROOT / "companion/pyproject.toml").read_text(encoding="utf-8")
    )
    require(
        companion["project"]["version"] == rc,
        "Companion metadata is out of sync with the candidate.",
    )
    target = ROOT / "release" / f"v{version}-rc{candidate}"
    target.parent.mkdir(exist_ok=True)
    require(not target.exists(), f"Candidate already exists at {target}.")
    with tempfile.TemporaryDirectory(prefix="candidate-", dir=target.parent) as scratch:
        staging = Path(scratch) / "staging"
        staging.mkdir()
        zip_name, wheel_name, _ = artifact_names(version, candidate)
        extension_sbom = create_extension(staging / zip_name)
        env = dict(
            os.environ, SOURCE_DATE_EPOCH=git("show", "-s", "--format=%ct", commit)
        )
        run(
            sys.executable,
            "-m",
            "build",
            "--no-isolation",
            "--outdir",
            str(staging),
            "companion",
            env=env,
        )
        companion_sbom, notices = smoke_companion(
            staging / wheel_name, rc, Path(scratch) / "venv"
        )
        write_json(staging / SBOMS[0], extension_sbom)
        write_json(staging / SBOMS[1], companion_sbom)
        write_notices(staging / "THIRD_PARTY_NOTICES.md", extension_sbom, notices)
        shutil.copyfile(
            ROOT / "docs/release/installation.md", staging / "installation.md"
        )
        shutil.copyfile(ROOT / "CHANGELOG.md", staging / "RELEASE_NOTES.md")
        artifacts = [
            {"name": path.name, "bytes": path.stat().st_size, "sha256": digest(path)}
            for path in sorted(staging.iterdir(), key=lambda item: item.name)
        ]
        write_json(
            staging / MANIFEST,
            {
                "schemaVersion": 1,
                "productVersion": version,
                "releaseCandidate": candidate,
                "companionVersion": rc,
                "sourceCommit": commit,
                "buildId": os.environ.get("GITHUB_RUN_ID", "local"),
                "protocol": 1,
                "schemas": {
                    "workflow": 1,
                    "testSuite": 1,
                    "generationProfile": 1,
                    "runReport": 1,
                    "runArtifact": 1,
                    "pdfProfile": 1,
                    "xlsxProfile": 1,
                },
                "sboms": {"extension": SBOMS[0], "companion": SBOMS[1]},
                "artifacts": artifacts,
                "verification": {
                    "distribution": "candidate-only",
                    "wheelInstall": "passed",
                    "wheelCli": "passed",
                    "browserStoreApproval": "pending",
                },
            },
        )
        (staging / SUMS).write_bytes(
            "".join(
                f"{digest(path)}  {path.name}\n"
                for path in sorted(staging.iterdir(), key=lambda item: item.name)
            ).encode()
        )
        verify(staging, commit)
        require(
            git("rev-parse", "HEAD") == commit and not git("status", "--porcelain"),
            "Source changed during packaging.",
        )
        staging.rename(target)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("prepare")
    build.add_argument("--candidate", type=int, default=1)
    check = commands.add_parser("verify")
    check.add_argument("directory", type=Path)
    check.add_argument("--commit")
    args = parser.parse_args()
    try:
        result = (
            prepare(args.candidate)
            if args.command == "prepare"
            else verify(args.directory, args.commit)
        )
    except (
        OSError,
        ValueError,
        KeyError,
        TypeError,
        BadZipFile,
        subprocess.SubprocessError,
        tarfile.TarError,
    ) as error:
        parser.exit(1, f"Candidate verification failed. {error}\n")
    print(result)


if __name__ == "__main__":
    main()
