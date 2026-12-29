import type {TabRequest, TabReplies} from '../core/messages';
import {readTabReply} from '../core/message-replies';

export async function sendToTab<R extends TabRequest>(tab: number, request: R,
  target: {documentId: string} | {frameId: number}): Promise<TabReplies[R['type']]> {
  const response: unknown = await chrome.tabs.sendMessage(tab, request, target);
  return readTabReply(request, response);
}
