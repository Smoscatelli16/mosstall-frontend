// lib/categoryTree.ts
export type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';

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

export const isVehicleCategoryInTree = (
  roots: CategoryNode[],
  categoryId: string
): boolean => {
  if (!categoryId) return false;
  const path = findCategoryPath(roots, categoryId);
  return path.some((node) => {
    const slug = normalizeText(node.slug || node.name);
    return (
      slug.includes('vehiculo') ||
      slug.includes('autos') ||
      slug.includes('motos') ||
      slug.includes('rodados') ||
      slug.includes('pickup') ||
      slug.includes('pick-up')
    );
  });
};