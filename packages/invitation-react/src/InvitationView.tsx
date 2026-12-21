import type { RenderContext, ResolvedSection } from '@everlune/invitation-core';
import type { ReactNode } from 'react';
import type { ReactTemplate, SectionComponent } from './types';
import { ScrollWorld } from './world/ScrollWorld';
import styles from './InvitationView.module.css';

export interface InvitationViewProps {
  readonly context: RenderContext;
  readonly template: ReactTemplate;
}

const renderSection = (
  template: ReactTemplate,
  section: ResolvedSection,
  context: RenderContext,
  index: number,
): ReactNode => {
  // The manifest/implementation pairing is verified by `validateReactTemplate`, and the
  // engine only emits sections declared in the manifest, so the lookup always succeeds.
  const Component = template.sections?.[section.type] as
    SectionComponent<typeof section.type> | undefined;
  if (!Component) {
    throw new Error(
      `Template "${context.template.id}" has no component for section "${section.type}"`,
    );
  }
  return <Component key={section.type} section={section} context={context} index={index} />;
};

/**
 * Renders a prepared invitation. Theme tokens arrive as CSS custom properties on a single
 * root element (one declaration block, inherited by everything below), plus `data-*`
 * switches for low-cardinality options. The template's stylesheet, if any, is hoisted into
 * `<head>` by React and deduplicated by id.
 */
export function InvitationView({ context, template }: InvitationViewProps) {
  const { Frame, stylesheet, world } = template;
  return (
    <>
      {stylesheet ? (
        <style href={stylesheet.id} precedence="everlune-template">
          {stylesheet.css}
        </style>
      ) : null}
      <div
        className={styles['root']}
        lang={context.document.lang}
        dir={context.document.dir}
        style={context.theme.cssVariables}
        data-template={context.template.id}
        data-motion={context.motion}
        {...context.theme.attributes}
      >
        <Frame context={context}>
          {world ? (
            <ScrollWorld world={world} context={context} />
          ) : (
            context.sections.map((section, index) =>
              renderSection(template, section, context, index),
            )
          )}
        </Frame>
      </div>
    </>
  );
}

/** Class that hides content visually while keeping it available to assistive technology. */
export const visuallyHiddenClass = styles['visuallyHidden'] ?? '';
