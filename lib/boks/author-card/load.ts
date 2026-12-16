import { bareHandle, publicRpc, type RpcOptions } from "@/lib/boks/author-preview";
import { authorCardFrom, authorCardMaterialsFrom, type AuthorCard, type AuthorCardMaterials } from "./model";

/**
 * The визитка read on the server with the publishable key, bounded like every
 * shared page (`author-preview.ts`): null on any failure, so the page says
 * "not found" rather than breaking.
 */

export async function loadAuthorCard(handle: string, options: RpcOptions = {}): Promise<AuthorCard | null> {
  const bare = bareHandle(handle);
  if (!bare) return null;
  return authorCardFrom(await publicRpc("get_boks_author_card", { p_handle: bare }, { timeoutMs: 3000, ...options }));
}

export async function loadAuthorCardMaterials(handle: string, options: RpcOptions = {}): Promise<AuthorCardMaterials | null> {
  const bare = bareHandle(handle);
  if (!bare) return null;
  return authorCardMaterialsFrom(await publicRpc("get_boks_author_card_materials", { p_handle: bare }, { timeoutMs: 3000, ...options }));
}
