// DOM-free stacking decisions for the admin overlay layer.

interface OverlayFlags {
  status: boolean;
  statusDialogForm: boolean;
}

/**
 * z-index class for the admin sidebar container. The backdrop, the sidebar,
 * and the list pages' dialog forms all sit at z-10, so DOM order decides and
 * the sidebar would cover the backdrop. While a dialog form is shown the
 * sidebar drops to z-0 so the backdrop catches clicks over it.
 */
export function sidebarLayerClass({ status, statusDialogForm }: OverlayFlags): 'z-0' | 'z-10' {
  return status && statusDialogForm ? 'z-0' : 'z-10';
}
