import { createStorageAtom } from './jotai-utils';

/** The user's last choice for the folded tool row on narrow screens; `null` until they make one. */
export const toolsOpenAtom = createStorageAtom<boolean | null>('composerToolsOpen', null);
