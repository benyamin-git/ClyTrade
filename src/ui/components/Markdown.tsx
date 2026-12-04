import ReactMarkdown from 'react-markdown'

export function Markdown({ children }: { children: string }) {
  return (
    <div className="flex flex-col gap-3 text-base leading-6 text-on-surface">
      <ReactMarkdown
        components={{
          h1: (props) => <h1 className="type-title mt-2 text-on-surface" {...props} />,
          h2: (props) => <h2 className="mt-3 text-base font-semibold text-on-surface" {...props} />,
          h3: (props) => <h3 className="type-label mt-3 text-on-surface-variant" {...props} />,
          p: (props) => <p className="leading-6" {...props} />,
          ul: (props) => <ul className="flex list-disc flex-col gap-1.5 ps-5" {...props} />,
          ol: (props) => <ol className="flex list-decimal flex-col gap-1.5 ps-5" {...props} />,
          li: (props) => <li className="leading-6" {...props} />,
          strong: (props) => <strong className="font-medium text-on-surface" {...props} />,
          a: (props) => (
            <a
              className="text-primary underline underline-offset-2"
              target="_blank"
              rel="noopener noreferrer"
              {...props}
            />
          ),
          code: (props) => (
            <code
              dir="ltr"
              className="rounded-app-xs border border-outline-soft bg-surface-container-high px-1.5 py-0.5 font-mono text-xs"
              {...props}
            />
          ),
          pre: (props) => (
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-app-sm border border-outline-soft bg-surface-container-high p-3 font-mono text-xs leading-5"
              {...props}
            />
          ),
          hr: (props) => <hr className="border-outline-variant" {...props} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
