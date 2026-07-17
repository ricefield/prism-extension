import { vi } from "vitest";

Object.defineProperty(globalThis, "chrome", {
  value: {
    runtime: {
      sendMessage: vi.fn(),
      onMessage: {
        addListener: vi.fn(),
        removeListener: vi.fn()
      },
      openOptionsPage: vi.fn()
    },
    storage: {
      local: {
        get: vi.fn(),
        set: vi.fn()
      }
    },
    tabs: {
      query: vi.fn(),
      onCreated: {
        addListener: vi.fn()
      },
      onUpdated: {
        addListener: vi.fn()
      },
      onActivated: {
        addListener: vi.fn()
      },
      onRemoved: {
        addListener: vi.fn()
      }
    },
    sidePanel: {
      setPanelBehavior: vi.fn(),
      setOptions: vi.fn()
    }
  },
  writable: true
});
