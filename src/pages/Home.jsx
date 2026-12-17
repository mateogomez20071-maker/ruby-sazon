import { Arrow, Photo } from '../components/ui'
import { waLink } from '../lib/data'

const services = [
  ['oculta', 'Cocina oculta', 'Tu menú de cada día', 'Comida recién hecha, con sabor criollo y porciones generosas. Pide y disfruta donde estés.', 'Ver menú del día', '#/menu'],
  ['eventos', 'Cocina para eventos', 'Momentos a lo grande', 'Una propuesta gourmet para celebraciones, encuentros empresariales y grandes ocasiones.', 'Reservar mi evento', '#/reservas'],
  ['mobiliario', 'Alquiler de mobiliario', 'Una mesa completa', 'Mesas, sillas y detalles para vestir tu evento. Coordinamos contigo cada necesidad.', 'Consultar mobiliario', '#/reservas'],
]

export default function Home() {
  return <>
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2 md:py-20">
      <div>
        <h1 className="h1">El sabor de casa, hecho extraordinario.</h1>
        <p className="mt-6 max-w-md text-muted">Menús que abrazan y eventos que se recuerdan. En Ruby Sazón llevamos nuestra tradición criolla a tu mesa, con un toque gourmet.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#/menu" className="btn btn-primary w-full sm:w-auto">Explorar el menú <Arrow /></a>
          <a href="#/reservas" className="btn btn-outline w-full sm:w-auto">Reservar un evento</a>
        </div>
        <p className="mt-6 text-xs text-muted">Cocina criolla · Preparado al día · Bajo pedido</p>
      </div>
      {/* Logo de la marca, recortado con fondo transparente (no un recorte CSS sobre fondo negro). */}
      <div className="mx-auto w-full max-w-[26rem] md:max-w-[30rem]">
        <Photo src="/img/logo-eventos.webp" alt="Logo de Ruby Sazón Eventos: Ruby con un plato de comida criolla" priority width={900} height={900} className="aspect-square w-full !object-contain drop-shadow-[0_18px_30px_rgba(114,43,59,0.18)]" />
      </div>
    </section>

    <section className="bg-blush">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2">
        <Photo src="/img/ruby.webp" alt="Ruby cocinando" width={1000} height={1333} className="aspect-[4/5] w-full max-w-md rounded-md" />
        <div>
          <h2 className="h2">Soy Ruby.<br />El sazón es mi historia.</h2>
          <p className="mt-5 text-sm">Mujer, emprendedora y chef. Mi cocina nace de las recetas de siempre, de los ingredientes frescos y de la alegría de reunirnos alrededor de una buena mesa.</p>
          <p className="mt-4 text-sm text-muted">Hoy transformo esa herencia criolla en menús diarios y experiencias gastronómicas para tus momentos más especiales.</p>
          <p className="mt-5 font-serif text-xl italic text-ruby">Con cariño, Ruby</p>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 py-14">
      <h2 className="h2">¿Qué cocinamos para ti?</h2>
      {/* Tres servicios como columnas separadas por líneas, no como tarjetas iguales. */}
      <div className="mt-8 grid divide-y divide-line border-y border-line md:grid-cols-3 md:divide-x md:divide-y-0">
        {services.map(([key, k, t, d, l, h]) => (
          <article key={key} className="py-7 md:px-7 md:first:pl-0 md:last:pr-0">
            <h3 className="font-serif text-2xl text-ruby">{t}</h3>
            <p className="mt-1 text-xs font-semibold text-ink/70">{k}</p>
            <p className="mt-3 text-sm text-muted">{d}</p>
            <a href={h} className="mt-5 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ruby underline-offset-4 hover:underline">{l} <Arrow /></a>
          </article>
        ))}
      </div>
    </section>

    <section className="bg-sage">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 md:flex-row md:items-center">
        <div>
          <h2 className="h2">Tú pones la ocasión.<br />Yo pongo el sazón.</h2>
          <p className="mt-4 text-sm">Cuéntame qué estás imaginando y lo planeamos juntos.</p>
        </div>
        <div className="flex w-full flex-col gap-3 md:w-56">
          <a href="#/reservas" className="btn btn-primary">Hacer una reserva <Arrow /></a>
          <a href={waLink('Hola Ruby, quiero conversar sobre mi evento.')} target="_blank" rel="noreferrer" className="btn btn-outline">Conversar por WhatsApp</a>
        </div>
      </div>
    </section>
  </>
}
