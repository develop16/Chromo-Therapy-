import { doc, getDoc, setDoc, onSnapshot, collection, query, orderBy, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';

export interface PackageConfig {
  id: string;
  name: string;
  price: string;
  features: string[];
}

export interface TestimonialConfig {
  id: string;
  name: string;
  role: string;
  content: string;
  avatar: string;
  rating: number;
}

export interface AppConfig {
  heroTitle: string;
  heroSubtitle: string;
  heroDescription: string;
  heroImage: string;
  premiumPrice: string;
  contactEmail: string;
  packages: PackageConfig[];
  testimonials: TestimonialConfig[];
}

export interface PaymentMethod {
  id: string;
  name: string;
  icon: string;
  order: number;
  enabled: boolean;
}

const CONFIG_DOC = 'config/app';

export const getAppConfig = async (): Promise<AppConfig | null> => {
  try {
    const d = await getDoc(doc(db, CONFIG_DOC));
    return d.exists() ? (d.data() as AppConfig) : null;
  } catch (err) {
    return handleFirestoreError(err, 'get', CONFIG_DOC);
  }
};

export const subscribeToConfig = (callback: (config: AppConfig) => void) => {
  return onSnapshot(doc(db, CONFIG_DOC), (snapshot) => {
    if (snapshot.exists()) {
      callback(snapshot.data() as AppConfig);
    }
  }, (err) => {
    handleFirestoreError(err, 'list', CONFIG_DOC);
  });
};

export const updateAppConfig = async (config: AppConfig) => {
  try {
    await setDoc(doc(db, CONFIG_DOC), config);
  } catch (err) {
    handleFirestoreError(err, 'update', CONFIG_DOC);
  }
};

export const getPaymentMethods = async (): Promise<PaymentMethod[]> => {
  try {
    const q = query(collection(db, 'paymentMethods'), orderBy('order', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentMethod));
  } catch (err) {
    return handleFirestoreError(err, 'list', 'paymentMethods');
  }
};

export const updatePaymentMethod = async (method: PaymentMethod) => {
  try {
    await setDoc(doc(db, 'paymentMethods', method.id), method);
  } catch (err) {
    handleFirestoreError(err, 'update', `paymentMethods/${method.id}`);
  }
};
