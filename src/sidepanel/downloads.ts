export function save(name: string, body: string, type = 'text/plain') {
  download(name, new Blob([body], {type}));
}

export function download(name: string, body: Blob) {
  const url = URL.createObjectURL(body);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
