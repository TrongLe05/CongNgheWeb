"use client"

// @dthu/ui 0.2.0 · block-auth (flat solid colors, ZERO gradients per project rule)
import * as React from "react"
import { Check, Circle, Eye, EyeOff } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { useCountdown } from "@/lib/use-countdown"

export { useCountdown }

/** Branding shared by every full-page auth screen; same props as `LoginPage` so one object themes the whole flow. */
export interface AuthBrandProps {
  /** Logo block above the form title. */
  brand?: React.ReactNode
  /** Headline of the brand panel. Without it the page is a single centred card (no side panel). */
  headline?: React.ReactNode
  /** Small uppercase organisation line above the headline. */
  org?: string
  /** Paragraph under the headline. */
  description?: string
  /** Bullet list of the brand panel. */
  features?: { icon?: React.ReactNode; title: string; description?: string }[]
  /** Footer line (bottom-left of the brand panel, under the card on phones). */
  footer?: string
}

export interface AuthLayoutProps extends AuthBrandProps {
  /** Round icon above the title (status of the screen: key, mail, lock...). */
  icon?: React.ReactNode
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** Tone of the icon bubble. */
  tone?: "primary" | "success" | "warning" | "destructive"
  children?: React.ReactNode
  className?: string
}

/** Split layout: the form is a plain column on desktop and becomes a card once the brand panel is hidden. */
const cardOnPhone =
  "max-lg:max-w-[440px] max-lg:rounded-[14px] max-lg:border max-lg:border-brand-ice max-lg:bg-brand-white max-lg:px-[30px] max-lg:pt-8 max-lg:pb-[26px] max-lg:shadow-[0_1px_2px_rgba(0,14,28,0.1),0_12px_26px_-8px_rgba(0,14,28,0.3),0_32px_64px_-24px_rgba(0,14,28,0.34)] max-sm:px-[22px] max-sm:pt-[26px] max-sm:pb-[22px]"
const cardAlways =
  "max-w-[440px] rounded-[14px] border border-brand-ice bg-brand-white px-[30px] pt-8 pb-[26px] shadow-[0_1px_2px_rgba(0,14,28,0.1),0_12px_26px_-8px_rgba(0,14,28,0.3),0_32px_64px_-24px_rgba(0,14,28,0.34)] max-sm:px-[22px] max-sm:pt-[26px] max-sm:pb-[22px]"
const toneBubble = {
  primary: "bg-brand-ice text-brand-blue",
  success: "bg-success/15 text-success",
  warning: "bg-brand-red/10 text-brand-red",
  destructive: "bg-brand-red/10 text-brand-red",
} as const

/**
 * Frame of the screens around login: forgot / reset password, OTP, change password.
 * With `headline` it is the split layout of `LoginPage` (solid DTHU Navy brand panel + 400px form column);
 * without it a single card on the solid sidebar navy. At <= 1023px the panel is hidden and the form sits on a card.
 */
export function AuthLayout({
  brand,
  headline,
  org,
  description,
  features,
  footer,
  icon,
  tone = "primary",
  title,
  subtitle,
  children,
  className,
}: AuthLayoutProps) {
  const split = headline != null
  return (
    <main
      id="main-content"
      tabIndex={-1}
      data-slot="auth-layout"
      className={cn(
        "relative grid min-h-dvh w-full overflow-y-auto bg-brand-white text-foreground outline-none",
        split ? "grid-cols-[1.02fr_0.98fr] max-lg:grid-cols-1 max-lg:bg-brand-blue" : "bg-brand-blue",
        className,
      )}
    >
      {split && (
        <aside
          aria-label="Giới thiệu hệ thống"
          className="relative hidden flex-col justify-center overflow-hidden border-r-[4px] border-brand-red bg-brand-blue px-12 py-[46px] text-brand-white lg:flex"
        >
          {/* Flat geometric grid motif (ZERO gradients) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 h-full w-[420px] text-brand-white/[0.06]"
            viewBox="0 0 420 520"
            fill="none"
          >
            <path d="M420 0V520M340 0V520M260 0V520M180 0V520M100 0V520" stroke="currentColor" strokeWidth="1" />
            <path d="M0 80H420M0 160H420M0 240H420M0 320H420M0 400H420M0 480H420" stroke="currentColor" strokeWidth="1" />
            <circle cx="340" cy="110" r="120" stroke="currentColor" strokeWidth="2" />
          </svg>

          <div className="relative">
            {org ? (
              <p className="m-0 mb-4 inline-flex items-center gap-2 rounded-full bg-brand-white px-3.5 py-1 text-micro font-bold tracking-[0.12em] text-brand-blue uppercase shadow-sm">
                <span className="size-2 rounded-full bg-brand-red" aria-hidden />
                {org}
              </p>
            ) : null}
            <p className="m-0 text-display leading-[1.18] font-extrabold tracking-[-0.015em] text-brand-white max-xl:text-[30px] [&_span]:mt-1 [&_span]:block [&_span]:text-brand-ice">
              {headline}
            </p>
            {description ? (
              <p className="mt-4 mb-0 max-w-[40ch] text-emph leading-relaxed [text-wrap:pretty] text-brand-ice">
                {description}
              </p>
            ) : null}
            {features?.length ? (
              <ul className="m-0 mt-7 grid list-none gap-3.5 p-0">
                {features.map((f) => (
                  <li key={f.title} className="flex items-start gap-3 text-body text-brand-white">
                    {f.icon ? (
                      <span
                        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-sky text-brand-white [&_svg]:size-4"
                        aria-hidden
                      >
                        {f.icon}
                      </span>
                    ) : null}
                    <span>
                      <strong className="font-semibold text-brand-white">{f.title}</strong>
                      {f.description ? (
                        <span className="block text-small text-brand-ice">{f.description}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {footer ? (
            <p className="absolute bottom-[40px] left-12 m-0 text-small text-brand-ice">{footer}</p>
          ) : null}
        </aside>
      )}
      <section
        className={cn(
          "grid content-center justify-items-center px-[34px] py-10 max-lg:px-6 max-sm:px-4 max-sm:py-7",
          split ? "bg-brand-white max-lg:bg-transparent" : "bg-transparent",
        )}
      >
        <div className={cn("w-full max-w-[400px]", split ? cardOnPhone : cardAlways)}>
          {brand && (
            <div className="mb-5 flex items-center gap-3 border-b border-brand-ice pb-4">{brand}</div>
          )}
          {icon && (
            <span
              aria-hidden
              className={cn("mb-4 grid size-12 place-items-center rounded-full [&_svg]:size-6", toneBubble[tone])}
            >
              {icon}
            </span>
          )}
          <h1 className="m-0 text-heading font-bold tracking-[-0.01em] text-brand-blue">{title}</h1>
          {subtitle && (
            <p className="m-0 mt-1.5 text-body leading-relaxed text-muted-foreground">{subtitle}</p>
          )}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? (
          <p
            className={cn(
              "mt-6 mb-0 text-center text-small text-brand-ice",
              split ? "hidden max-lg:block" : "block",
            )}
          >
            {footer}
          </p>
        ) : null}
      </section>
    </main>
  )
}

export interface AuthFieldProps extends Omit<React.ComponentProps<"input">, "id"> {
  id: string
  label: string
  /** Leading icon (inside the input, 18px). */
  icon?: React.ReactNode
  /** Error text; also sets `aria-invalid`. */
  error?: string
  hint?: string
  /** Password inputs get a show/hide button unless this is false. */
  revealable?: boolean
}

const inputCls =
  "h-[46px] w-full rounded-[9px] border border-brand-blue/30 bg-brand-white pr-11 text-lead text-foreground outline-none transition-[border-color,box-shadow] duration-[120ms] placeholder:text-subtle-foreground focus:border-brand-blue focus:shadow-focus-field disabled:cursor-not-allowed disabled:bg-brand-ice/50 aria-invalid:border-brand-red"

/** Labelled 46px text field of the auth screens, with leading icon, inline error and (for passwords) a show/hide button. */
export function AuthField({
  id,
  label,
  icon,
  error,
  hint,
  revealable = true,
  type = "text",
  className,
  ...props
}: AuthFieldProps) {
  const [show, setShow] = React.useState(false)
  const isPassword = type === "password"
  const describedBy =
    [error ? `${id}-err` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-body font-semibold text-foreground">
        {label}
      </label>
      <div className="relative flex items-center">
        {icon && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-[13px] text-brand-sky [&_svg]:size-[18px]"
          >
            {icon}
          </span>
        )}
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            inputCls,
            icon ? "pl-[41px]" : "pl-3.5",
            !(isPassword && revealable) && "pr-3.5",
            className,
          )}
          {...props}
        />
        {isPassword && revealable && (
          <button
            type="button"
            aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={show}
            onClick={() => setShow((s) => !s)}
            className="absolute right-1.5 grid size-9 cursor-pointer place-items-center rounded-[7px] border-0 bg-transparent p-0 text-muted-foreground outline-none hover:bg-brand-ice/60 hover:text-brand-blue focus-visible:shadow-focus"
          >
            {show ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="m-0 mt-1 text-caption text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="m-0 mt-1 text-caption font-medium text-brand-red">
          {error}
        </p>
      )}
    </div>
  )
}

/** Full-width 47px primary button of the auth screens. */
export function AuthSubmit({ className, children, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="submit"
      className={cn(
        "h-[47px] w-full rounded-[9px] border-brand-blue bg-brand-blue text-lead text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark",
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  )
}

/** Text-style button (links such as "Quay lại đăng nhập"). */
export function AuthLink({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-9 cursor-pointer items-center border-0 bg-transparent px-1 text-control font-semibold text-brand-blue outline-none hover:text-brand-sky hover:underline focus-visible:shadow-focus disabled:cursor-not-allowed disabled:text-subtle-foreground disabled:no-underline",
        className,
      )}
      {...props}
    />
  )
}

/** Error banner at the top of an auth form. */
export function AuthError({ children }: { children?: React.ReactNode }) {
  return children ? (
    <p role="alert" className="m-0 rounded-lg border border-brand-red/30 bg-brand-red/10 px-3.5 py-2.5 text-small font-medium text-brand-red">
      {children}
    </p>
  ) : null
}

export interface PasswordRule {
  id: string
  label: string
  test: (password: string) => boolean
}

/** Default policy: at least 8 characters, upper and lower case, a digit and a symbol. */
export const defaultPasswordRules: PasswordRule[] = [
  { id: "length", label: "Ít nhất 8 ký tự", test: (p) => p.length >= 8 },
  { id: "case", label: "Có chữ hoa (A-Z) và chữ thường (a-z)", test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { id: "digit", label: "Có ít nhất 1 chữ số (0-9)", test: (p) => /\d/.test(p) },
  { id: "symbol", label: "Có ít nhất 1 ký tự đặc biệt", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
]

/** How many rules a password passes and whether it passes all of them. */
export function evaluatePassword(password: string, rules: PasswordRule[] = defaultPasswordRules) {
  const checks = rules.map((r) => ({ id: r.id, label: r.label, ok: r.test(password) }))
  const passed = checks.filter((c) => c.ok).length
  return { checks, passed, total: rules.length, valid: passed === rules.length }
}

const strengthMeta = [
  { label: "Quá yếu", tone: "destructive" },
  { label: "Yếu", tone: "destructive" },
  { label: "Trung bình", tone: "warning" },
  { label: "Khá", tone: "warning" },
  { label: "Mạnh", tone: "success" },
] as const

/** Strength bar plus the checklist of rules. */
export function PasswordStrength({
  password,
  rules = defaultPasswordRules,
  className,
}: {
  password: string
  rules?: PasswordRule[]
  className?: string
}) {
  const { checks, passed, total } = evaluatePassword(password, rules)
  const level = password ? Math.min(4, Math.round((passed / total) * 4)) : 0
  const meta = strengthMeta[level]!
  return (
    <div data-slot="password-strength" className={cn("grid gap-2 rounded-lg border border-brand-blue/15 bg-brand-ice/45 p-3", className)}>
      <div className="flex items-center gap-3">
        <Progress
          value={password ? Math.max(8, (passed / total) * 100) : 0}
          tone={meta.tone}
          aria-label="Độ mạnh mật khẩu"
          className="h-1.5 flex-1"
        />
        <span aria-live="polite" className="w-24 text-right text-caption font-semibold text-muted-foreground">
          {password ? meta.label : "Chưa nhập"}
        </span>
      </div>
      <ul className="m-0 grid list-none gap-1 p-0">
        {checks.map((c) => (
          <li
            key={c.id}
            data-ok={c.ok}
            className={cn("flex items-center gap-2 text-caption", c.ok ? "font-medium text-success" : "text-muted-foreground")}
          >
            {c.ok ? <Check aria-hidden className="size-3.5 shrink-0" /> : <Circle aria-hidden className="size-3.5 shrink-0" />}
            <span>
              {c.label}
              <span className="sr-only">{c.ok ? " — đạt" : " — chưa đạt"}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
