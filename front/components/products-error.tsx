type ProductsErrorProps = {
  message: string;
  onRetry?: () => void;
};

export function ProductsError({ message, onRetry }: ProductsErrorProps) {
  return (
    <div role="alert" className="flex flex-col gap-2">
      <p className="text-sm text-red-700 dark:text-red-400">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}
