import type { SheriffConfig } from '@sheriff-arch/sheriff-core';

export const config: SheriffConfig = {
  entryFile: 'src/main.ts',
  autoTagging: false,
  enableBarrelLess: false,
  excludeRoot: false,
  modules: {
    'src/app/workspace/shell': ['scope:workspace', 'type:shell'],
    'src/app/workspace/feat/<feature>': ['scope:workspace', 'type:feat'],
    'src/app/workspace/feat/<feature>/ui/<component>': ['scope:workspace', 'type:ui'],
    'src/app/workspace/ui/<component>': ['scope:workspace', 'type:ui'],
    'src/app/workspace/data-access': ['scope:workspace', 'type:data-access'],
    'src/app/workspace/domain': ['scope:workspace', 'type:domain'],
    'src/app/workspace/util': ['scope:workspace', 'type:util'],
    'src/app/shared/ui/<component>': ['scope:shared', 'type:ui'],
    'src/app/shared/util': ['scope:shared', 'type:util'],
  },
  depRules: {
    root: ['type:shell', 'scope:shared'],
    'scope:workspace': ['scope:workspace', 'scope:shared'],
    'scope:shared': ['scope:shared'],
    'type:shell': ['type:feat', 'type:ui', 'type:data-access', 'type:domain', 'type:util'],
    'type:feat': ['type:ui', 'type:data-access', 'type:domain', 'type:util'],
    'type:ui': ['type:ui', 'type:domain', 'type:util'],
    'type:data-access': ['type:data-access', 'type:domain', 'type:util'],
    'type:domain': ['type:domain'],
    'type:util': ['type:util'],
  },
};
