import { linkOnlyFilePath } from "@/lib/boks/link-only";

/**
 * The introduction's files that belong to living authors: the film of their
 * three readings, their portraits, the pictures of their Series and the lines
 * shown without sound (`tour.json`). Permission to publish on boks is not
 * permission to put them on GitHub, so they live in a folder of the link-only
 * store (docs/onboarding.md). The address is no secret: every visitor gets it.
 *
 * A changed file gets a new name: browsers keep the old one.
 */
const folder = "d402vwDqZA4UR4p4DfBVtQ";

export function tourMedia(file: string) {
  return linkOnlyFilePath(folder, file);
}
