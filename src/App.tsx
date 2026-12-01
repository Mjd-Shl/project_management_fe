export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-sm space-y-6 rounded-xl bg-white p-8 shadow-lg">
        <h1 className="text-2xl font-bold text-primary">Primary color test</h1>
        <div className="rounded-lg bg-primary p-6 text-white">bg-primary: #315c96</div>
        <div className="rounded-lg border-2 border-primary p-6 text-primary">
          Primary border and text
        </div>
      </section>
    </main>
  )
}
