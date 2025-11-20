import { supabase } from './supabase-client';
import { queryCards, getCardByKey } from './local-db';

type QueryBuilder = {
  select: (columns: string) => QueryBuilder;
  eq: (column: string, value: any) => QueryBuilder;
  neq: (column: string, value: any) => QueryBuilder;
  ilike: (column: string, pattern: string) => QueryBuilder;
  in: (column: string, values: any[]) => QueryBuilder;
  limit: (count: number) => QueryBuilder;
  order: (column: string, options?: { ascending?: boolean }) => QueryBuilder;
  maybeSingle: () => Promise<{ data: any | null; error: any }>;
  single: () => Promise<{ data: any; error: any }>;
  then: (resolve: (value: { data: any[]; error: any }) => void) => Promise<void>;
};

let useFallback = typeof window === 'undefined';

function buildLocalQuery(filters: any): any[] {
  // Start with the isActive filter if specified
  let results = queryCards({
    isActive: filters.isActive !== undefined ? filters.isActive : undefined
  });

  if (filters.eq) {
    Object.entries(filters.eq).forEach(([key, value]) => {
      results = results.filter((card: any) => card[key] === value);
    });
  }

  if (filters.neq) {
    Object.entries(filters.neq).forEach(([key, value]) => {
      results = results.filter((card: any) => card[key] !== value);
    });
  }

  if (filters.ilike) {
    Object.entries(filters.ilike).forEach(([key, pattern]) => {
      const searchTerm = (pattern as string).replace(/%/g, '').toLowerCase();
      results = results.filter((card: any) =>
        card[key]?.toString().toLowerCase().includes(searchTerm)
      );
    });
  }

  if (filters.in) {
    Object.entries(filters.in).forEach(([key, values]) => {
      results = results.filter((card: any) => (values as any[]).includes(card[key]));
    });
  }

  if (filters.limit) {
    results = results.slice(0, filters.limit);
  }

  return results;
}

export function createFallbackClient() {
  const originalFrom = supabase.from.bind(supabase);

  return {
    from: (table: string) => {
      console.log(`[FALLBACK] from('${table}') called, useFallback=${useFallback}, isServer=${typeof window === 'undefined'}`);

      if (!useFallback || table !== 'cached_cards') {
        console.log(`[FALLBACK] Using original Supabase client for table '${table}'`);
        return originalFrom(table);
      }

      console.log(`[FALLBACK] Using local CSV fallback for 'cached_cards'`);
      const filters: any = {};
      let selectColumns = '*';

      const queryBuilder: any = {
        select: (columns: string) => {
          selectColumns = columns;
          return queryBuilder;
        },
        eq: (column: string, value: any) => {
          console.log(`[FALLBACK] .eq('${column}', ${value})`);
          if (!filters.eq) filters.eq = {};
          // Map is_active to isActive filter for queryCards
          if (column === 'is_active') {
            filters.isActive = value;
            console.log(`[FALLBACK] Mapped is_active to isActive=${value}`);
          } else {
            filters.eq[column] = value;
          }
          return queryBuilder;
        },
        neq: (column: string, value: any) => {
          if (!filters.neq) filters.neq = {};
          filters.neq[column] = value;
          return queryBuilder;
        },
        ilike: (column: string, pattern: string) => {
          if (!filters.ilike) filters.ilike = {};
          filters.ilike[column] = pattern;
          return queryBuilder;
        },
        in: (column: string, values: any[]) => {
          if (!filters.in) filters.in = {};
          filters.in[column] = values;
          return queryBuilder;
        },
        limit: (count: number) => {
          filters.limit = count;
          return queryBuilder;
        },
        order: (column: string, options?: { ascending?: boolean }) => {
          // Implement if needed
          return queryBuilder;
        },
        maybeSingle: async () => {
          const results = buildLocalQuery(filters);
          return {
            data: results.length > 0 ? results[0] : null,
            error: null
          };
        },
        single: async () => {
          const results = buildLocalQuery(filters);
          if (results.length === 0) {
            return { data: null, error: { message: 'No rows found' } };
          }
          return { data: results[0], error: null };
        },
        then: async (resolve: any) => {
          console.log(`[FALLBACK] Executing query with filters:`, filters);
          const results = buildLocalQuery(filters);
          console.log(`[FALLBACK] Query returned ${results.length} results`);
          resolve({ data: results, error: null });
        }
      };

      return queryBuilder;
    },
    auth: supabase.auth,
    storage: supabase.storage,
    functions: supabase.functions,
    realtime: supabase.realtime,
    schema: supabase.schema,
  };
}

export const supabaseFallback = createFallbackClient();
