import { tr } from "../i18n";
import { trGroup } from "../spec";
import type { Template } from "../types";

/** Казахская обёртка ручного шаблона: анкета и предупреждения через словарь, текст — свой build. */
export function kkTemplate(t: Template, title: string, build: Template["build"]): Template {
  return {
    ...t,
    lang: "kk",
    title,
    groups: t.groups.map((g) => trGroup(g, "kk")),
    calc: t.calc && ((d) => t.calc!(d).map((c) => ({ label: tr(c.label, "kk"), value: tr(c.value, "kk") }))),
    validate: (d) => t.validate(d).map((w) => ({ ...w, text: tr(w.text, "kk") })),
    build,
  };
}
