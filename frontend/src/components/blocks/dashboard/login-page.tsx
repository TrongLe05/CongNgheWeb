"use client"

// @dthu/ui 0.2.0 · block-dashboard (LoginPage template, flat solid colors, ZERO gradients)
import * as React from "react"
import { Eye, EyeOff, Lock, User } from "lucide-react"
import { cn } from "@/lib/utils"

export interface LoginFeature {
  icon?: React.ReactNode
  title: string
  description?: string
}

export interface LoginPageProps {
  /** Logo block above the form title (right pane). */
  brand?: React.ReactNode
  headline: React.ReactNode
  features: LoginFeature[]
  /** Small uppercase organisation line above the headline. */
  org?: string
  /** Paragraph under the headline. */
  description?: string
  /** Footer line (bottom-left of the brand panel, under the card on phones). */
  footer?: string
  title?: string
  subtitle?: string
  usernameLabel?: string
  usernamePlaceholder?: string
  submitting?: boolean
  error?: string
  ssoLabel?: string
  ssoIcon?: React.ReactNode
  supportText?: string
  supportLinkLabel?: string
  onSubmit?: (v: { username: string; password: string; remember: boolean }) => void
  onSso?: () => void
  onForgot?: () => void
  onSupport?: () => void
}

const field = "relative flex items-center"
const input =
  "h-[46px] w-full rounded-[9px] border border-brand-blue/30 bg-brand-white pr-11 pl-[41px] text-lead text-foreground outline-none transition-[border-color,box-shadow] duration-[120ms] placeholder:text-subtle-foreground focus:border-brand-blue focus:shadow-focus-field disabled:cursor-not-allowed disabled:bg-brand-ice/50 aria-invalid:border-brand-red"
const link =
  "inline-flex min-h-9 cursor-pointer items-center border-0 bg-transparent px-1 text-control font-semibold text-brand-blue hover:text-brand-sky hover:underline focus-visible:shadow-focus"

/**
 * Split login template (DTHU Kit `LoginPage`): solid DTHU Navy brand panel (1.02fr) + 400px form pane (0.98fr).
 * At <= 1023px the brand panel hides and the form sits cleanly on a card over solid DTHU Navy.
 * Uses a single visible `<h1>` on the form title so heading hierarchy is valid on all screen sizes.
 */
export function LoginPage({
  brand,
  headline,
  features,
  org,
  description,
  footer,
  title = "Đăng nhập",
  subtitle = "Tài khoản do Nhà trường cấp",
  usernameLabel = "Tài khoản",
  usernamePlaceholder = "Nhập tài khoản",
  submitting,
  error,
  ssoLabel = "Đăng nhập bằng SSO",
  ssoIcon,
  supportText = "Quay lại cổng thông tin?",
  supportLinkLabel = "Về Trang chủ",
  onSubmit,
  onSso,
  onForgot,
  onSupport,
}: LoginPageProps) {
  const [show, setShow] = React.useState(false)
  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [remember, setRemember] = React.useState(false)
  const [touched, setTouched] = React.useState(false)
  const userErr = touched && !username.trim() ? `Vui lòng nhập ${usernameLabel.toLowerCase()}` : undefined
  const passErr = touched && !password ? "Vui lòng nhập mật khẩu" : undefined

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative grid min-h-dvh w-full grid-cols-[1.02fr_0.98fr] overflow-y-auto bg-brand-white text-foreground outline-none max-lg:grid-cols-1 max-lg:bg-brand-blue"
    >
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
        </div>
        {footer ? (
          <p className="absolute bottom-[40px] left-12 m-0 text-small text-brand-ice">{footer}</p>
        ) : null}
      </aside>

      <section className="grid content-center justify-items-center bg-brand-white px-[34px] py-10 max-lg:bg-transparent max-lg:px-6 max-sm:px-4 max-sm:py-7">
        <div className="w-full max-w-[400px] max-lg:max-w-[440px] max-lg:rounded-[14px] max-lg:border max-lg:border-brand-ice max-lg:bg-brand-white max-lg:px-[30px] max-lg:pt-8 max-lg:pb-[26px] max-lg:shadow-[0_1px_2px_rgba(0,14,28,0.1),0_12px_26px_-8px_rgba(0,14,28,0.3),0_32px_64px_-24px_rgba(0,14,28,0.34)] max-sm:px-[22px] max-sm:pt-[26px] max-sm:pb-[22px]">
          {brand && (
            <div className="mb-5 flex items-center gap-3 border-b border-brand-ice pb-4">{brand}</div>
          )}
          <h1 className="m-0 text-heading font-bold tracking-[-0.01em] text-brand-blue">{title}</h1>
          <p className="m-0 mt-1.5 text-body leading-relaxed text-muted-foreground">{subtitle}</p>
          <form
            className="mt-6 grid gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              setTouched(true)
              if (!username.trim() || !password) return
              onSubmit?.({ username: username.trim(), password, remember })
            }}
          >
            {error && (
              <p
                role="alert"
                className="m-0 rounded-lg border border-brand-red/30 bg-brand-red/10 px-3.5 py-2.5 text-small font-medium text-brand-red"
              >
                {error}
              </p>
            )}
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-body font-semibold text-foreground">
                {usernameLabel}
              </label>
              <div className={field}>
                <User
                  aria-hidden
                  className="pointer-events-none absolute left-[13px] size-[18px] text-brand-sky"
                />
                <input
                  id="login-username"
                  className={input}
                  type="text"
                  name="username"
                  autoComplete="username"
                  placeholder={usernamePlaceholder}
                  value={username}
                  disabled={submitting}
                  aria-invalid={userErr ? true : undefined}
                  aria-describedby={userErr ? "login-username-err" : undefined}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              {userErr && (
                <p id="login-username-err" role="alert" className="m-0 mt-1 text-caption font-medium text-brand-red">
                  {userErr}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-body font-semibold text-foreground">
                Mật khẩu
              </label>
              <div className={field}>
                <Lock
                  aria-hidden
                  className="pointer-events-none absolute left-[13px] size-[18px] text-brand-sky"
                />
                <input
                  id="login-password"
                  className={input}
                  type={show ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu"
                  value={password}
                  disabled={submitting}
                  aria-invalid={passErr ? true : undefined}
                  aria-describedby={passErr ? "login-password-err" : undefined}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={show}
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-1.5 grid size-9 cursor-pointer place-items-center rounded-[7px] border-0 bg-transparent p-0 text-muted-foreground outline-none hover:bg-brand-ice/60 hover:text-brand-blue focus-visible:shadow-focus"
                >
                  {show ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
                </button>
              </div>
              {passErr && (
                <p id="login-password-err" role="alert" className="m-0 mt-1 text-caption font-medium text-brand-red">
                  {passErr}
                </p>
              )}
            </div>
            <div className="-mt-1 flex items-center justify-between gap-3">
              <label className="m-0 inline-flex min-h-9 cursor-pointer items-center gap-2 text-control text-muted-foreground">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="m-0 size-4 accent-brand-blue"
                />
                Ghi nhớ tài khoản
              </label>
              {onForgot && (
                <button type="button" onClick={onForgot} className={link}>
                  Quên mật khẩu?
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex h-[47px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[9px] border border-brand-blue bg-brand-blue text-lead font-semibold text-brand-white transition-colors duration-[130ms] hover:enabled:border-brand-blue-dark hover:enabled:bg-brand-blue-dark focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-[0.62]"
            >
              {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
            {onSso && (
              <>
                <div className="my-0.5 flex items-center gap-3 text-small text-muted-foreground before:h-px before:flex-1 before:bg-brand-ice before:content-[''] after:h-px after:flex-1 after:bg-brand-ice after:content-['']">
                  hoặc
                </div>
                <button
                  type="button"
                  onClick={onSso}
                  className="flex h-[47px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[9px] border border-brand-blue/35 bg-brand-white text-lead font-semibold text-brand-blue transition-colors duration-[130ms] hover:border-brand-blue hover:bg-brand-ice focus-visible:shadow-focus [&_svg]:size-[21px]"
                >
                  {ssoIcon}
                  {ssoLabel}
                </button>
              </>
            )}
            {onSupport && (
              <p className="m-0 mt-2 text-center text-body text-muted-foreground">
                {supportText}{" "}
                <button type="button" onClick={onSupport} className={cn(link, "text-body")}>
                  {supportLinkLabel}
                </button>
              </p>
            )}
          </form>
        </div>
        {footer ? (
          <p className="mt-6 mb-0 hidden text-center text-small text-brand-ice max-lg:block">{footer}</p>
        ) : null}
      </section>
    </main>
  )
}
