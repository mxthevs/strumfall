/** Everything that can go wrong with the picture (SPEC-004, F-11). */
export const PICTURE_CODES = ["could-not-draw", "picture-lost", "resolution-lowered", "too-slow"] as const;
export type PictureCode = (typeof PICTURE_CODES)[number];
