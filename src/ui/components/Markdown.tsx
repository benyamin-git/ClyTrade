import {
  isValidElement,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react'
import ReactMarkdown from 'react-markdown'
import { Link } from 'react-router'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

const MIN_DISPLAY_SCALE = 0.75

function DisplayMath({ className, children, ...props }: ComponentPropsWithoutRef<'span'>) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    let active = true
    const fit = () => {
      if (!active) return
      element.style.fontSize = ''
      const available = element.parentElement?.clientWidth ?? element.clientWidth
      if (available <= 0) return
      let scale = 1
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const needed = element.scrollWidth
        if (needed <= available) break
        const next = scale * (available / needed) * 0.99
        if (next <= MIN_DISPLAY_SCALE) {
          element.style.fontSize = `${MIN_DISPLAY_SCALE}em`
          break
        }
        scale = next
        element.style.fontSize = `${scale}em`
      }
    }
    fit()
    const parent = element.parentElement
    const observer =
      typeof ResizeObserver !== 'undefined' && parent ? new ResizeObserver(fit) : null
    if (observer && parent) observer.observe(parent)
    else if (typeof window !== 'undefined') window.addEventListener('resize', fit)
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(fit)
    }
    return () => {
      active = false
      observer?.disconnect()
      if (!observer && typeof window !== 'undefined') window.removeEventListener('resize', fit)
    }
  }, [])

  return (
    <span
      ref={ref}
      dir="ltr"
      tabIndex={0}
      className={`max-w-full overflow-x-auto overscroll-none ${className ?? ''}`}
      {...props}
    >
      {children}
    </span>
  )
}

function textFromChildren(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map((child) => textFromChildren(child)).join('')
  if (isValidElement<{ children?: ReactNode }>(children)) {
    return textFromChildren(children.props.children)
  }
  return ''
}

function stripLeadingTitle(markdown: string): string {
  return markdown.replace(/^\s*#\s+[^\n]+\n+/, '')
}

function isInternalHref(href: string | undefined): href is string {
  return href !== undefined && href.startsWith('/') && !href.startsWith('//')
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="flex flex-col gap-3 text-base leading-6 text-on-surface">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: (props) => <h1 className="type-title mt-2 text-on-surface" {...props} />,
          h2: (props) => <h2 className="mt-3 text-base font-semibold text-on-surface" {...props} />,
          h3: (props) => <h3 className="type-label mt-3 text-on-surface-variant" {...props} />,
          p: (props) => <p className="leading-6" {...props} />,
          ul: (props) => <ul className="flex list-disc flex-col gap-2 ps-5" {...props} />,
          ol: (props) => <ol className="flex list-decimal flex-col gap-2 ps-5" {...props} />,
          li: (props) => <li className="leading-6" {...props} />,
          strong: (props) => <strong className="font-medium text-on-surface" {...props} />,
          a: ({ href, ...props }) =>
            isInternalHref(href) ? (
              <Link className="text-primary underline underline-offset-2" to={href} {...props} />
            ) : (
              <a
                className="text-primary underline underline-offset-2"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                {...props}
              />
            ),
          span: ({ className, children, ...props }) => {
            if (typeof className === 'string' && className.includes('katex-display')) {
              return (
                <DisplayMath className={className} {...props}>
                  {children}
                </DisplayMath>
              )
            }
            if (typeof className === 'string' && className.includes('katex')) {
              return (
                <span dir="ltr" className={className} {...props}>
                  {children}
                </span>
              )
            }
            return (
              <span className={className} {...props}>
                {children}
              </span>
            )
          },
          code: (props) => (
            <code
              dir="ltr"
              className="rounded-app-xs border border-outline-soft bg-surface-container-high px-2 py-0.5 font-mono text-xs"
              {...props}
            />
          ),
          pre: ({ children }) => (
            <div
              dir="ltr"
              tabIndex={0}
              className="overflow-x-auto overscroll-none rounded-app-sm border border-outline-soft bg-surface-container-high"
            >
              <pre dir="ltr" className="p-3 font-mono text-xs leading-5">
                <code>{textFromChildren(children)}</code>
              </pre>
            </div>
          ),
          table: ({ children, ...props }) => {
            const ltr = !/[\u0590-\u08FF]/.test(textFromChildren(children))
            return (
              <div tabIndex={0} className="overflow-x-auto overscroll-none">
                <table
                  dir={ltr ? 'ltr' : undefined}
                  className="w-full border-collapse text-sm"
                  {...props}
                >
                  {children}
                </table>
              </div>
            )
          },
          thead: (props) => <thead className="border-b border-outline-variant" {...props} />,
          tr: (props) => <tr className="border-b border-outline-soft last:border-0" {...props} />,
          th: (props) => (
            <th className="type-label px-3 py-2 text-start text-on-surface-variant" {...props} />
          ),
          td: (props) => <td className="px-3 py-2 align-top" {...props} />,
          hr: (props) => <hr className="border-outline-variant" {...props} />,
        }}
      >
        {stripLeadingTitle(children)}
      </ReactMarkdown>
    </div>
  )
}
