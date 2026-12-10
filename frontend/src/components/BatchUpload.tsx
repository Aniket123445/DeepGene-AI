import { IconFileUpload } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api, API_MODE } from '../api/client'
import { titleCase } from '../lib/cancer'
import { pct } from '../lib/format'
import { Button } from './Button'
import { FigCard } from './FigCard'
import { ErrorNote } from './QueryState'

/** Upload a CSV (rows = samples, first column = sample id, other columns = genes). */
export function BatchUpload() {
  const [file, setFile] = useState<File | null>(null)
  const batch = useMutation({ mutationFn: api.predictBatch })

  return (
    <FigCard fig="Batch · CSV upload" title="Classify your own samples">
      <p className="text-[13px] text-muted">
        One row per sample, first column = sample id, other columns = gene symbols with log-scale expression
        (as in TCGA PANCAN). Up to 100 samples, 20 MB.
      </p>
      {API_MODE === 'browser' && (
        <p className="mt-2 text-[12px] text-faint">Runs entirely in your browser: the file is never uploaded anywhere.</p>
      )}
      {(
        <>
          <label className="mt-4 flex cursor-pointer items-center gap-3 border border-dashed border-line-strong p-4 text-[13px] hover:bg-tint">
            <IconFileUpload size={20} className="text-forest" aria-hidden="true" />
            <span>{file ? file.name : 'Choose a .csv file'}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              aria-label="CSV file"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); batch.reset() }}
            />
          </label>
          <Button className="mt-3" disabled={!file || batch.isPending} onClick={() => file && batch.mutate(file)}>
            {batch.isPending ? 'Classifying…' : 'Classify file →'}
          </Button>
        </>
      )}
      {batch.error && <div className="mt-4"><ErrorNote error={batch.error} /></div>}
      {batch.data && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[480px] text-[13px]" aria-label="Batch results">
            <thead>
              <tr className="label border-b border-line text-left">
                <th className="py-2 font-normal">Sample</th><th className="font-normal">Prediction</th>
                <th className="font-normal">Confidence</th><th className="font-normal">Imputed genes</th>
              </tr>
            </thead>
            <tbody>
              {batch.data.map((r) => (
                <tr key={r.sample_id} className="border-b border-line">
                  <td className="py-1.5 font-mono text-[12px]">{r.sample_id}</td>
                  <td>{titleCase(r.result.predicted_class)}</td>
                  <td className="num">{pct(r.result.confidence, 1)}</td>
                  <td className={`num ${r.result.genes_imputed > 500 ? 'text-clay' : ''}`}>{r.result.genes_imputed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FigCard>
  )
}
