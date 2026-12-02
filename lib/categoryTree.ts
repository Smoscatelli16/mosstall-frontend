// lib/categoryTree.ts
export type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';
export type DeliveryMode = 'BOTH' | 'DELIVERY_ONLY' | 'PICKUP_ONLY';

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  level?: number;
  storeType?: ListingType;
  parentId?: string | null;
  children?: CategoryNode[];
};

export type CategoryBreadcrumbItem = {
  id: string;
  name: string;
  slug: string;
  level: number;
};

export type FlatCategoryEntry = {
  node: CategoryNode;
  path: CategoryNode[];
  breadcrumbText: string;
  isLeaf: boolean;
};

const normalizeText = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const filterTreeByStoreType = (
  roots: CategoryNode[],
  storeType?: ListingType | ''
): CategoryNode[] => {
  if (!Array.isArray(roots) || roots.length === 0) return [];
  if (!storeType) return roots;

  const exactMatches = roots.filter((root) => root.storeType === storeType);
  if (exactMatches.length > 0) return exactMatches;

  return roots.filter((root) => {
    const name = normalizeText(root.name);
    const isVarios = name.includes('varios') || name.includes('otros');
    if (storeType === 'SERVICIO') return name.includes('servicio') || isVarios;
    if (storeType === 'INFOPRODUCTO') {
      return name.includes('infoproducto') || name.includes('digital') || isVarios;
    }
    return (
      !name.includes('servicio') && !name.includes('infoproducto') && !name.includes('digital')
    );
  });
};

export const flattenCategoriesWithPath = (roots: CategoryNode[]): FlatCategoryEntry[] => {
  const result: FlatCategoryEntry[] = [];

  const walk = (nodes: CategoryNode[], trail: CategoryNode[]) => {
    for (const node of nodes) {
      const nextTrail = [...trail, node];
      const children = Array.isArray(node.children) ? node.children : [];
      const isLeaf = children.length === 0;

      result.push({
        node,
        path: nextTrail,
        breadcrumbText: nextTrail.map((item) => item.name).join(' › '),
        isLeaf,
      });

      if (!isLeaf) {
        walk(children, nextTrail);
      }
    }
  };

  walk(roots, []);
  return result;
};

export const findCategoryPath = (
  roots: CategoryNode[],
  targetIdOrSlug: string
): CategoryNode[] => {
  if (!targetIdOrSlug) return [];

  const search = (nodes: CategoryNode[], trail: CategoryNode[]): CategoryNode[] | null => {
    for (const node of nodes) {
      const nextTrail = [...trail, node];
      if (node.id === targetIdOrSlug || node.slug === targetIdOrSlug) {
        return nextTrail;
      }
      if (node.children && node.children.length > 0) {
        const found = search(node.children, nextTrail);
        if (found) return found;
      }
    }
    return null;
  };

  return search(roots, []) || [];
};

export const searchCategoriesPredictively = (
  roots: CategoryNode[],
  rawQuery: string,
  limit = 16
): FlatCategoryEntry[] => {
  const query = normalizeText(rawQuery.trim());
  if (!query) return [];

  const tokens = query.split(/\s+/).filter(Boolean);
  const flat = flattenCategoriesWithPath(roots);

  const scored = flat
    .map((entry) => {
      const leafText = normalizeText(entry.node.name);
      const fullText = normalizeText(entry.breadcrumbText);
      const slugText = normalizeText(entry.node.slug.replace(/-/g, ' '));
      const haystack = `${leafText} ${fullText} ${slugText}`;

      const matchesAll = tokens.every((token) => haystack.includes(token));
      if (!matchesAll) return null;

      let score = 0;
      if (entry.isLeaf) score += 40;
      if (leafText.startsWith(query)) score += 35;
      else if (leafText.includes(query)) score += 20;
      if (fullText.includes(query)) score += 10;
      score += entry.path.length * 5;

      return { entry, score };
    })
    .filter((item): item is { entry: FlatCategoryEntry; score: number } => item !== null)
    .sort((a, b) => b.score - a.score || a.entry.breadcrumbText.localeCompare(b.entry.breadcrumbText));

  return scored.slice(0, limit).map((item) => item.entry);
};

const hasVehicleKeyword = (rawValue: string): boolean => {
  const slug = normalizeText(rawValue);
  return (
    slug.includes('vehiculo') ||
    slug.includes('autos') ||
    slug.includes('motos') ||
    slug.includes('rodados') ||
    slug.includes('pickup') ||
    slug.includes('pick-up') ||
    slug.includes('camioneta')
  );
};

const hasRealEstateKeyword = (rawValue: string): boolean => {
  const slug = normalizeText(rawValue);
  return (
    slug.includes('inmueble') ||
    slug.includes('propiedad') ||
    slug.includes('alquiler') ||
    slug.includes('terreno') ||
    slug.includes('lote') ||
    slug.includes('departamento') ||
    slug.includes('casa-en-venta')
  );
};

export const isVehicleCategoryInTree = (
  roots: CategoryNode[],
  categoryId: string
): boolean => {
  if (!categoryId) return false;
  const path = findCategoryPath(roots, categoryId);
  return path.some((node) => hasVehicleKeyword(node.slug || node.name));
};

export const isClassifiedCategoryInTree = (
  roots: CategoryNode[],
  categoryId: string
): boolean => {
  if (!categoryId) return false;
  const path = findCategoryPath(roots, categoryId);
  return path.some((node) => {
    const token = node.slug || node.name;
    return hasVehicleKeyword(token) || hasRealEstateKeyword(token);
  });
};

export const isClassifiedListing = (params: {
  type?: ListingType | string;
  price?: number;
  categorySlugOrName?: string | null;
  breadcrumbSlugsOrNames?: string[];
  hasVehicleSpecs?: boolean;
}): boolean => {
  if (params.type === 'SERVICIO' && (!params.price || Number(params.price) <= 0)) {
    return true;
  }
  if (params.hasVehicleSpecs) return true;

  const tokens = [
    params.categorySlugOrName || '',
    ...(Array.isArray(params.breadcrumbSlugsOrNames) ? params.breadcrumbSlugsOrNames : []),
  ].filter(Boolean);

  return tokens.some((token) => hasVehicleKeyword(token) || hasRealEstateKeyword(token));
};

export const buildWhatsAppDirectUrl = (params: {
  rawPhone?: string | null;
  productTitle: string;
  formattedPrice: string;
  productUrl: string;
}): string | null => {
  if (!params.rawPhone) return null;
  let digits = String(params.rawPhone).replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('0')) digits = digits.slice(1);
  if (!digits.startsWith('54')) {
    digits = digits.startsWith('9') ? `54${digits}` : `549${digits}`;
  }

  const text = `Hola! Vi tu publicación "${params.productTitle}" (${params.formattedPrice}) en Mission Vende y me interesa consultar: ${params.productUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
};