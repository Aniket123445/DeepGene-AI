/** React Query hooks: caching, loading and error state for every API call. */
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'

const STATIC = { staleTime: Infinity } // reports don't change while the page is open

export const useHealth = () =>
  useQuery({ queryKey: ['health'], queryFn: api.health, refetchInterval: 30_000 })
export const useModelInfo = () => useQuery({ queryKey: ['model-info'], queryFn: api.modelInfo, ...STATIC })
export const useModelGenes = () => useQuery({ queryKey: ['model-genes'], queryFn: api.modelGenes, ...STATIC })
export const useDatasetInfo = () => useQuery({ queryKey: ['dataset'], queryFn: api.datasetInfo, ...STATIC })
export const usePerformance = () => useQuery({ queryKey: ['performance'], queryFn: api.performance, ...STATIC })
export const useGlobalExplanation = () =>
  useQuery({ queryKey: ['explain-global'], queryFn: api.globalExplanation, ...STATIC })
export const useExamples = () => useQuery({ queryKey: ['examples'], queryFn: api.examples, ...STATIC })
export const useExample = (id: string | null) =>
  useQuery({ queryKey: ['example', id], queryFn: () => api.example(id!), enabled: !!id, placeholderData: keepPreviousData, ...STATIC })

export const usePredict = () =>
  useMutation({
    mutationFn: ({ expression, exampleId }: { expression: Record<string, number>; exampleId?: string }) =>
      api.predict(expression, exampleId),
  })

export const useExplain = () =>
  useMutation({
    mutationFn: ({ expression, exampleId }: { expression: Record<string, number>; exampleId?: string }) =>
      api.explain(expression, exampleId),
  })
