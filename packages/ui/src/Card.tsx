import * as React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
}

/** Surface container used across dashboard and admin panels. */
export function Card({ title, className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark ${className}`}
      {...props}
    >
      {title ? (
        <h3 className="mb-2 text-sm font-semibold text-navy dark:text-white">
          {title}
        </h3>
      ) : null}
      {children}
    </div>
  );
}
