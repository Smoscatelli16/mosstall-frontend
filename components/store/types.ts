// components/store/types.ts
export type StoreType = 'PRODUCT_STORE' | 'SERVICE_PROFESSIONAL' | 'DIGITAL_CREATOR';

export interface SavedBankAccount {
  id: string;
  label: string;
  bankOrWallet: string | null;
  cbuOrCvu: string | null;
  alias: string | null;
  holderName: string;
  isDefault: boolean;
}

export interface CreateStoreFieldErrors {
  storeName?: string;
  payment?: string;
  holderName?: string;
  cuil?: string;
  dniFront?: string;
  selfie?: string;
}