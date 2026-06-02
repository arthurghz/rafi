export function DemoSection() {
  return (
    <section id="demo" className="border-y border-border bg-muted/30 py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-6">
        <div className="mb-8 text-center">
          <span className="text-sm font-medium text-primary">En acción</span>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            Mirá rafi en acción.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Del pedido a la cocina y al reparto en tiempo real — un recorrido por la plataforma.
          </p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <video
            className="aspect-video w-full"
            src="/demo.webm"
            controls
            autoPlay
            muted
            loop
            playsInline
          />
        </div>
      </div>
    </section>
  );
}
