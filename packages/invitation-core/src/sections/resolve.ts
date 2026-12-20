import type { Diagnostic } from '../models/diagnostics';
import type { Invitation } from '../schemas/invitation';
import type { TemplateManifest } from '../schemas/manifest';
import { sectionSchema, type Section } from '../schemas/sections';

/**
 * Applies the template's section rules to the invitation's sections:
 *
 * 1. Hidden sections are dropped — unless the template requires them.
 * 2. Sections the template does not implement are dropped (with a diagnostic).
 * 3. Required sections missing from the invitation are added with default content.
 * 4. Order: the invitation's order when the template allows reordering (with added required
 *    sections first), otherwise the template's declared order.
 */
export const resolveSections = (
  invitation: Invitation,
  manifest: TemplateManifest,
): { sections: Section[]; diagnostics: Diagnostic[] } => {
  const { order, required, allowReorder } = manifest.sections;
  const diagnostics: Diagnostic[] = [];
  const kept: Section[] = [];

  invitation.sections.forEach((section, index) => {
    if (!order.includes(section.type)) {
      if (section.visible) {
        diagnostics.push({
          severity: 'warning',
          code: 'SECTION_UNSUPPORTED',
          path: `sections.${index}`,
          message: `Template "${manifest.id}" does not support the "${section.type}" section; it is not shown`,
        });
      }
      return;
    }
    if (!section.visible) {
      if (!required.includes(section.type)) return;
      diagnostics.push({
        severity: 'info',
        code: 'SECTION_REQUIRED_FORCED_VISIBLE',
        path: `sections.${index}.visible`,
        message: `Template "${manifest.id}" always shows the "${section.type}" section`,
      });
    }
    kept.push(section);
  });

  const added: Section[] = [];
  for (const type of required) {
    if (kept.some((section) => section.type === type)) continue;
    // Required sections are derivable (enforced at registration), so `{ type }` is valid.
    added.push(sectionSchema.parse({ type }));
    diagnostics.push({
      severity: 'info',
      code: 'SECTION_REQUIRED_ADDED',
      message: `Template "${manifest.id}" added the required "${type}" section`,
    });
  }

  const sections = allowReorder
    ? [...added, ...kept]
    : [...added, ...kept].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));

  return { sections, diagnostics };
};
