import type { ButtonHTMLAttributes, ReactNode } from "react";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip: string;
  label?: string;
  testId?: string;
  children: ReactNode;
}

export function IconButton({
  tooltip,
  label,
  testId,
  type = "button",
  children,
  ...props
}: IconButtonProps) {
  return (
    <div className="ctrl-item">
      <button type={type} className="icon-btn" data-testid={testId} {...props}>
        {children}
        {label ? <span className="icon-btn-label">{label}</span> : null}
      </button>
      <span className="tooltip" role="tooltip">
        {tooltip}
      </span>
    </div>
  );
}
