// src/components/SearchTracker.tsx
"use client";

import { useEffect, useRef } from 'react';
import posthog from 'posthog-js';

interface SearchTrackerProps {
    searchParams: any;
    resultsCount: number;
}

const SCROLL_THRESHOLDS = [50, 75, 100] as const;

export default function SearchTracker({ searchParams, resultsCount }: SearchTrackerProps) {
    const lastSearchStr = useRef('');
    const reachedScrollThresholds = useRef<Set<number>>(new Set());

    // 1. Rastreo de Búsquedas y Demanda Insatisfecha (Task 55.2)
    useEffect(() => {
        const currentSearchStr = JSON.stringify(searchParams);
        
        if (Object.keys(searchParams).length > 0 && currentSearchStr !== lastSearchStr.current) {
            const query = searchParams.search;
            const category = searchParams.category;
            const type = searchParams.type;

            if (query || category || type) {
                if (resultsCount === 0) {
                    posthog.capture('search_unmatched', {
                        search_query: query || '',
                        category_filter: category || null,
                        type_filter: type || null,
                        results_count: 0
                    });
                } else {
                    posthog.capture('search_performed', {
                        search_query: query || '',
                        category_filter: category || null,
                        type_filter: type || null,
                        results_count: resultsCount
                    });
                }
            }
            lastSearchStr.current = currentSearchStr;
        }
    }, [searchParams, resultsCount]);

    // 2. Scroll Depth Tracker Pasivo en Catálogo (Task 56.2)
    useEffect(() => {
        // Reiniciamos los umbrales si el usuario aplica nuevos filtros o cambia de página
        reachedScrollThresholds.current.clear();

        const handleScroll = () => {
            const scrollTop = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            if (docHeight <= 0) return;

            const scrollPercent = Math.round((scrollTop / docHeight) * 100);

            for (const threshold of SCROLL_THRESHOLDS) {
                if (scrollPercent >= threshold && !reachedScrollThresholds.current.has(threshold)) {
                    reachedScrollThresholds.current.add(threshold);
                    posthog.capture('scroll_depth_reached', {
                        page_type: 'catalog',
                        depth_percentage: threshold,
                        has_active_filters: Object.keys(searchParams).length > 0,
                        results_count: resultsCount
                    });
                }
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [searchParams, resultsCount]);

    return null;
}