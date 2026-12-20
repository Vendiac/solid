/** Marker for filter output that is already safe HTML (image_tag, stylesheet_tag, ...). */

export class SolidSafeHtml {
  constructor(readonly html: string) {}
}
export const safe = (html: string): SolidSafeHtml => new SolidSafeHtml(html);
export const isSafeHtml = (v: unknown): v is SolidSafeHtml => v instanceof SolidSafeHtml;
