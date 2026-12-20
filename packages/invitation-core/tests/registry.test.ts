import { describe, expect, it, vi } from 'vitest';
import {
  createTemplateRegistry,
  InvitationError,
  TemplateContractError,
  validateManifest,
} from '../src/index';
import { testManifest } from './helpers';

const contractProblems = (manifest: unknown): string[] => {
  try {
    validateManifest(manifest);
  } catch (error) {
    expect(error).toBeInstanceOf(TemplateContractError);
    return [...(error as TemplateContractError).problems];
  }
  throw new Error('expected a contract violation');
};

describe('validateManifest', () => {
  it('accepts a valid manifest and applies defaults', () => {
    const manifest = validateManifest(testManifest({ requiredContent: undefined }));
    expect(manifest.sections.allowReorder).toBe(false);
    expect(manifest.requiredContent).toEqual([]);
  });

  it('reports structural problems with paths', () => {
    const problems = contractProblems(testManifest({ id: 'Bad Id', version: '1.0' }));
    expect(problems.join('\n')).toMatch(/id:.*kebab-case/);
    expect(problems.join('\n')).toMatch(/version:.*MAJOR\.MINOR\.PATCH/);
  });

  it('rejects non-derivable required sections and duplicates', () => {
    const problems = contractProblems(
      testManifest({
        sections: { order: ['hero', 'gallery', 'hero'], required: ['gallery', 'rsvp'] },
      }),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        'sections.order: "hero" listed twice',
        'sections.required: "gallery" cannot be required (its content cannot be derived)',
        'sections.required: "rsvp" is not in sections.order',
      ]),
    );
  });

  it('rejects incomplete or inconsistent template messages', () => {
    const problems = contractProblems(
      testManifest({
        supportedLocales: ['en', 'ar'],
        messages: {
          en: {
            'template.kicker': 'Hi {name}',
            'section.story.title': 'How it began {oops}',
            'bogus.key': 'x',
          },
          ar: {},
        },
      }),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        'messages.ar: missing translation for "template.kicker"',
        expect.stringMatching(/section\.story\.title: placeholders/),
        expect.stringMatching(/bogus\.key: unknown engine key/),
      ]),
    );
  });

  it('rejects unknown customization paths', () => {
    expect(
      contractProblems(testManifest({ theme: { defaults: {}, customizable: ['colors.sparkle'] } })),
    ).toEqual(['theme.customizable: "colors.sparkle" is not a theme path']);
  });

  it('rejects inaccessible default palettes and presets', () => {
    const problems = contractProblems(
      testManifest({
        theme: {
          defaults: {},
          presets: {
            pale: { name: { en: 'Pale', ar: 'باهت' }, tokens: { colors: { text: '#dddddd' } } },
          },
        },
      }),
    );
    expect(problems[0]).toMatch(/^theme\.presets\.pale: Contrast/);
  });
});

describe('TemplateRegistry', () => {
  const impl = { name: 'impl' };

  it('registers, resolves and lists templates', () => {
    const registry = createTemplateRegistry<typeof impl>();
    registry.register({ manifest: testManifest({ id: 'zeta' }), load: async () => impl });
    registry.register({ manifest: testManifest({ id: 'alpha' }), load: async () => impl });
    expect(registry.list().map((t) => t.id)).toEqual(['alpha', 'zeta']);
    const resolved = registry.resolve('alpha');
    expect(resolved.ok && resolved.value.id).toBe('alpha');
    expect(registry.list()[0]?.presets).toEqual([
      { id: 'night', name: { en: 'Night', ar: 'ليل' } },
    ]);
  });

  it('detects duplicate id@version registrations', () => {
    const registry = createTemplateRegistry();
    registry.register({ manifest: testManifest(), load: async () => impl });
    expect(() => registry.register({ manifest: testManifest(), load: async () => impl })).toThrow(
      /already registered/,
    );
  });

  it('manages versions: latest by default, major lines, exact pins', () => {
    const registry = createTemplateRegistry();
    for (const version of ['1.0.0', '1.10.0', '1.2.0', '2.0.0']) {
      registry.register({ manifest: testManifest({ version }), load: async () => impl });
    }
    const version = (spec?: string) => {
      const result = registry.resolve('test-template', spec);
      return result.ok ? result.value.version : result.error.code;
    };
    expect(registry.versions('test-template')).toEqual(['2.0.0', '1.10.0', '1.2.0', '1.0.0']);
    expect(version()).toBe('2.0.0');
    expect(version('1')).toBe('1.10.0');
    expect(version('1.2.0')).toBe('1.2.0');
    expect(version('3')).toBe('TEMPLATE_VERSION_NOT_FOUND');
    expect(registry.list()).toHaveLength(1);
  });

  it('reports unknown templates', () => {
    const result = createTemplateRegistry().resolve('nope');
    expect(!result.ok && result.error.code).toBe('TEMPLATE_NOT_FOUND');
  });

  it('loads implementations lazily and only once', async () => {
    const load = vi.fn(async () => impl);
    const registry = createTemplateRegistry<typeof impl>();
    const manifest = registry.register({ manifest: testManifest(), load });
    expect(load).not.toHaveBeenCalled();
    const [a, b] = await Promise.all([registry.load(manifest), registry.load(manifest)]);
    expect(a).toBe(impl);
    expect(b).toBe(impl);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not cache load failures', async () => {
    const load = vi
      .fn<() => Promise<typeof impl>>()
      .mockRejectedValueOnce(new Error('chunk failed'))
      .mockResolvedValue(impl);
    const registry = createTemplateRegistry<typeof impl>();
    const manifest = registry.register({ manifest: testManifest(), load });
    const failure = await registry.load(manifest).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(InvitationError);
    expect((failure as InvitationError).code).toBe('TEMPLATE_LOAD_FAILED');
    expect((failure as InvitationError).cause).toEqual(new Error('chunk failed'));
    await expect(registry.load(manifest)).resolves.toBe(impl);
  });

  it('runs the adapter implementation validator', async () => {
    const registry = createTemplateRegistry<typeof impl>({
      validateImplementation: (manifest) => {
        throw new TemplateContractError(manifest.id, ['missing section components']);
      },
    });
    const manifest = registry.register({ manifest: testManifest(), load: async () => impl });
    const failure = (await registry.load(manifest).catch((e: unknown) => e)) as InvitationError;
    expect(failure.code).toBe('TEMPLATE_LOAD_FAILED');
    expect(failure.cause).toBeInstanceOf(TemplateContractError);
  });
});
