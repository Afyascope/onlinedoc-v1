export interface Category {
  name: string;
}

export interface Image {
  url: string;
  alternativeText?: string;
  mime?: string;
  ext?: string;
  width?: number;
  height?: number;
}

export interface RelatedHealthContent {
  id: number;
  slug: string;
  locale?: string;
  title?: string;
  name?: string;
  description?: string;
  shortDescription?: string;
  image?: Image | null;
}

export interface Article {
  title: string;
  articleType?: "condition" | "symptom" | "diagnosis" | "investigation" | "treatment" | "medication" | "procedure" | "prevention" | "lifestyle" | "patient-education" | "clinical-guide";
  description: string;
  slug: string;
  content: string;
  dynamic_zone: any[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  locale: string;
  image: Image | null;
  categories: Category[]
  conditions?: RelatedHealthContent[];
  treatments?: RelatedHealthContent[];
  medicalTests?: RelatedHealthContent[];
  healthGuides?: RelatedHealthContent[];
  nutritionGuides?: RelatedHealthContent[];
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  plans: any[];
  perks: any[];
  featured?: boolean;
  images: any[];
  categories?: any[];
  file?: any;
};
