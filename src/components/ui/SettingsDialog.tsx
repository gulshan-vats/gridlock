import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { useUIStore } from '../../store/uiStore';

const SHORTCUTS = [
  { key: 'V', desc: 'Select tool' },
  { key: 'D', desc: 'Draw Road tool' },
  { key: 'S', desc: 'Place Signal tool' },
  { key: 'Space', desc: 'Start / Pause simulation' },
  { key: 'Esc', desc: 'Cancel active drawing / close dialog' },
  { key: 'F', desc: 'Toggle fullscreen map' },
  { key: 'Ctrl/Cmd + Z', desc: 'Undo last road action' },
];

export function SettingsDialog() {
  const activeDialog = useUIStore((s) => s.activeDialog);
  const setActiveDialog = useUIStore((s) => s.setActiveDialog);
  const open = activeDialog === 'settings';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setActiveDialog(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-md border border-[#292929] bg-[#111111] p-5"
          >
            <div className="flex items-center justify-between border-b border-[#292929] pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-white" />
                <h3 className="font-heading text-base font-semibold text-white">
                  Controls & Keyboard Shortcuts
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDialog(null)}
                className="rounded p-1 text-[#737373] hover:bg-[#222222] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {SHORTCUTS.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded border border-[#292929] bg-[#181818] px-3 py-2 text-xs"
                >
                  <span className="text-[#A3A3A3]">{item.desc}</span>
                  <kbd className="rounded border border-[#292929] bg-[#090909] px-1.5 py-0.5 font-mono text-[11px] text-white">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded border border-[#292929] bg-[#090909] p-3 text-[11px] leading-relaxed text-[#737373]">
              Road Drawing: Click to place vertices, double-click to complete a
              road, press Backspace to remove the last point, or press Escape to
              cancel.
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
