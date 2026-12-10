/** Общие стороны для шаблонов. */

/** Госорган-адресат: без ИИН/БИН, с должностью руководителя в шапке. */
export const GOV = (name: string, addr: string, head: string) => ({ role: "Адресат", kind: "org" as const, head: true, noId: true, ex: { name, addr, head } });
