export interface AnalysisResult {
  isValid?: boolean;
  retryMessage?: string;
  suggestions?: string[];
  season: string;
  subtone: string;
  contrast: string;
  value: string;
  description: string;
  palette: string[];
  makeupAdvice: string;
  clothingAdvice: string;
  jewelryAdvice: string;
  hairAdvice: string;
  shoppingSuggestions: {
    category: string;
    items: {
      name: string;
      brand: string;
      reason: string;
      estimatedPrice: string;
      imageUrl?: string;
      storeUrl?: string;
    }[];
  }[];
  colorsToAvoid: string[];
  outfitExamples: { name: string, color: string, category: string }[];
  colorCombinations?: string;
  ethicalAdvice?: string;
}

export interface Post {
  id: string;
  user: string;
  avatar: string;
  content: string;
  image?: string;
  likes: number;
  comments: number;
  tags: string[];
  createdAt: string;
}

export const USER_LEVELS = {
  FREE: 'free',
  PREMIUM: 'premium'
};

export interface User {
  uid: string;
  displayName: string;
  email: string;
  level: string;
  avatar?: string;
  analysisCount: number;
  savedAnalyses: (AnalysisResult & { id: string, date: string }) [];
  createdAt: string;
  updatedAt: string;
}
