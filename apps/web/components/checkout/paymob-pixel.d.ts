// Paymob's Pixel SDK registers its class on `window` (no ESM export); see its README.
declare global {
  interface Window {
    Pixel?: new (options: {
      publicKey: string;
      clientSecret: string;
      paymentMethods: string[];
      elementId: string;
      disablePay?: boolean;
      showSaveCard?: boolean;
      forceSaveCard?: boolean;
      beforePaymentComplete?: (method: string) => Promise<boolean>;
      afterPaymentComplete?: (response: unknown) => Promise<void> | void;
      onPaymentCancel?: () => Promise<void> | void;
      cardValidationChanged?: (valid: boolean) => void;
      customStyle?: Record<string, unknown>;
    }) => unknown;
  }
}

export {};
