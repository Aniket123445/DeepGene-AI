/** DeepGene mark: a 3x2 expression-tile "mini heatmap". */
export function Logo({ withText = true }: { withText?: boolean }) {
  const tiles = ['bg-forest', 'bg-sage', 'bg-sage-soft', 'bg-sage-soft', 'bg-forest', 'bg-sage']
  return (
    <span className="inline-flex items-center gap-2">
      <span className="grid grid-cols-3 gap-[2px]" aria-hidden="true">
        {tiles.map((c, i) => (
          <span key={i} className={`h-[7px] w-[7px] ${c}`} />
        ))}
      </span>
      {withText && (
        <span className="text-[15px] font-medium tracking-tight">
          DeepGene<span className="text-sage">.ai</span>
        </span>
      )}
    </span>
  )
}
