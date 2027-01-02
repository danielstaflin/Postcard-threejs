/**
 * The type to store a video as, from its file name or its own type. iPhone
 * .mov files hold the same H.264 as .mp4 but some browsers refuse them by
 * name, so everything that isn't clearly something else is called mp4.
 */
export function videoType(nameOrType: string): string {
  if (/webm$/i.test(nameOrType)) return 'video/webm';
  if (/3gpp?$/i.test(nameOrType)) return 'video/3gpp';
  return 'video/mp4';
}
