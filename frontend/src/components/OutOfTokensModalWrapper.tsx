'use client';

import { useTokens } from '../context/TokenContext';
import { OutOfTokensModal } from './OutOfTokensModal';

export function OutOfTokensModalWrapper() {
  const { showOutOfTokensModal, setShowOutOfTokensModal } = useTokens();

  return (
    <OutOfTokensModal
      open={showOutOfTokensModal}
      onOpenChange={setShowOutOfTokensModal}
    />
  );
}
