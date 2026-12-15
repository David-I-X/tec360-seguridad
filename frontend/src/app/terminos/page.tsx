import type { Metadata } from "next"
import Link from "next/link"
import {
  Scale,
  Building2,
  ShieldCheck,
  Wrench,
  Camera,
  AlertTriangle,
  RotateCcw,
  Wallet,
  Gavel,
  FileText,
  UserCheck,
  ArrowLeft,
} from "lucide-react"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = {
  title: "Términos y Condiciones de Uso | KROVAL",
  description:
    "Términos y condiciones de uso y contratación de la plataforma tecnológica KROVAL (antes Tec360), operada por TrackTec S.A.S. en Colombia. Marco legal Ley 1480 de 2011 y Ley 527 de 1999.",
}

export default function TerminosPage() {
  return (
    <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#64748B] pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver al portal</span>
          </Link>
          <OrvaLogo size="sm" tone="adaptive" />
        </div>

        <div className="border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-6 sm:p-8 text-center space-y-4">
          <div className="inline-flex items-center gap-2">
            <Badge variant="default">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contrato de Adhesión &amp; Términos de Servicio</span>
            </Badge>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
            Términos y Condiciones de Uso
          </h1>
          <p className="text-[#334155] dark:text-[#CBD5E1] text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Plataforma <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">KROVAL (antes Tec360 Seguridad)</strong> ·
            Operada por <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">TrackTec S.A.S.</strong>
            <br />
            En cumplimiento de la Ley 1480 de 2011 (Estatuto del Consumidor), Ley 527 de 1999 (Comercio Electrónico) y
            legislación mercantil colombiana.
          </p>
          <div className="font-mono text-xs uppercase tracking-[0.08em] text-[#334155] dark:text-[#CBD5E1]">
            Última actualización: 19 de Agosto de 2026 · Vigencia: Indefinida
          </div>
        </div>

        <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] rounded-none p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <Building2 className="w-6 h-6 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-1" aria-hidden="true" />
            <div className="space-y-3 text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1]">
              <h2 className="font-display text-lg font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                1. Identificación de las Partes y Titularidad
              </h2>
              <p>
                Los presentes Términos y Condiciones regulan el acceso, navegación y uso de la plataforma tecnológica{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">KROVAL (antes Tec360)</strong> (sitio web{" "}
                <a
                  href="https://tec-360.tech"
                  className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  https://tec-360.tech
                </a>{" "}
                y aplicaciones móviles para Android e iOS), de propiedad exclusiva de{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">TrackTec S.A.S.</strong>, sociedad comercial
                constituida bajo las leyes colombianas (Ley 1258 de 2008), con domicilio principal en el Distrito
                Especial de Ciencia, Tecnología e Innovación de Medellín, Antioquia, Colombia.
              </p>
              <p className="text-xs sm:text-sm">
                Al crear una cuenta, interactuar o solicitar/aceptar un servicio a través de la plataforma, el usuario
                (en adelante &ldquo;Cliente&rdquo;, &ldquo;Técnico&rdquo; o &ldquo;Usuario&rdquo;) declara ser mayor de
                18 años de edad, poseer plena capacidad jurídica para obligarse y aceptar sin reserva alguna el presente
                contrato de adhesión digital (art. 14, Ley 527 de 1999).
              </p>
            </div>
          </div>
        </section>

        <div className="space-y-6 text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                2. Calificación Operativa: Portal de Contacto (Art. 53, Ley 1480 de 2011)
              </h2>
            </div>
            <p>
              En estricto apego al{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">artículo 53 de la Ley 1480 de 2011</strong> y a la
              doctrina vinculante de la Superintendencia de Industria y Comercio (SIC),{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                KROVAL (antes Tec360) opera y califica jurídicamente como un &ldquo;Portal de Contacto&rdquo;
              </strong>{" "}
              e intermediario telemático (SaaS).
            </p>
            <div className="p-4 flat-readout-light dark:flat-readout-dark space-y-2 text-xs sm:text-sm">
              <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Delimitación Expresa de Roles:</p>
              <ul className="list-disc list-inside space-y-1.5">
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">TrackTec S.A.S.:</strong> Provee exclusivamente
                  la infraestructura digital, el software de emparejamiento geográfico, el sistema de cotizaciones
                  telemáticas y la pasarela tecnológica.
                </li>
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">El Técnico Instalador:</strong> Es un
                  profesional o contratista independiente que ofrece y ejecuta materialmente los servicios de
                  instalación, revisión o mantenimiento de GPS, alarmas y cámaras bajo su propia autonomía técnica y
                  directiva.
                </li>
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Contrato Autónomo:</strong> La relación
                  contractual sustantiva de prestación de servicios técnicos automotrices se suscribe y perfecciona{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    de manera directa y exclusiva entre el Cliente y el Técnico
                  </strong>
                  . TrackTec S.A.S. no es parte de dicho contrato técnico ni asume responsabilidad solidaria por vicios
                  ocultos de mano de obra o componentes físicos no provistos por la sociedad.
                </li>
              </ul>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <UserCheck className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                3. Naturaleza Jurídica y Autonomía de los Técnicos
              </h2>
            </div>
            <p>
              Los Técnicos registrados en KROVAL son profesionales autónomos que actúan como contratistas independientes.{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                No existe relación laboral, vínculo de subordinación continuada ni contrato de trabajo
              </strong>{" "}
              entre TrackTec S.A.S. y los Técnicos (art. 23, Código Sustantivo del Trabajo).
            </p>
            <p>
              Los filtros de admisión (validación de Cédula de Ciudadanía, certificados de idoneidad técnica oficial y
              cuestionarios de competencia) constituyen{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                estándares objetivos de seguridad comunitaria y control de calidad del marketplace
              </strong>
              , y bajo ninguna circunstancia configuran directrices de carácter patronal o subordinante. Los técnicos
              eligen con total libertad su disponibilidad horaria, zona de cobertura y aceptación o rechazo de
              solicitudes.
            </p>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <Wallet className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                4. Modelo Económico, Billetera Virtual y Facturación Fiscal
              </h2>
            </div>
            <p>El funcionamiento del marketplace se estructura bajo el siguiente esquema económico y tributario:</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="p-4 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-2">
                <h3 className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                  <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Billetera Digital &amp; Comisión Tecnológica</span>
                </h3>
                <p>
                  El Técnico mantiene un saldo prepagado en su billetera virtual interna. Por cada servicio aceptado y
                  completado a través de la plataforma, el sistema debita automáticamente una{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    comisión por intermediación tecnológica del 10%
                  </strong>{" "}
                  sobre el valor acordado.
                </p>
              </div>
              <div className="p-4 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-2">
                <h3 className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Facturación Electrónica DIAN</span>
                </h3>
                <p>
                  TrackTec S.A.S. emite la{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Factura Electrónica de Venta correspondiente única y exclusivamente al valor de la comisión
                    tecnológica del 10%
                  </strong>
                  , liquidando el IVA correspondiente (19% sobre la comisión) bajo el Régimen Simple de Tributación (RST
                  - Responsabilidad 47) y código de actividad CIIU 6209A.
                </p>
              </div>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <Camera className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                5. Protocolo de Auditoría Fotográfica y Respaldo Probatorio
              </h2>
            </div>
            <p>
              Para garantizar la transparencia técnica y constituir acervo probatorio ante eventuales controversias o
              quejas ante la Superintendencia de Industria y Comercio (SIC), la aplicación exige el registro fotográfico
              en tres fases obligatorias:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-center pt-2">
              <div className="p-3.5 flat-readout-light dark:flat-readout-dark">
                <div className="font-mono font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] mb-1">
                  1. Pre-Servicio (Antes)
                </div>
                <div>Estado inicial del automotor, tablero, luces y condiciones preexistentes.</div>
              </div>
              <div className="p-3.5 flat-readout-light dark:flat-readout-dark">
                <div className="font-mono font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] mb-1">
                  2. Instalación (Durante)
                </div>
                <div>Conexión técnica de cableado, ubicación del dispositivo y protecciones.</div>
              </div>
              <div className="p-3.5 flat-readout-light dark:flat-readout-dark">
                <div className="font-mono font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] mb-1">
                  3. Cierre (Después)
                </div>
                <div>Prueba de funcionamiento en plataforma, encendido y entrega del vehículo.</div>
              </div>
            </div>
            <p className="text-xs pt-2">
              El usuario y el técnico otorgan a TrackTec S.A.S. una licencia de uso perpetua, gratuita y no exclusiva
              sobre estas fotografías exclusivamente para fines de auditoría, control de calidad y defensa jurídica en
              procesos de consumo o judiciales.
            </p>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <Wrench className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                6. Régimen de Garantías y Derecho de Retracto (Art. 47, Ley 1480)
              </h2>
            </div>
            <div className="space-y-3">
              <p>
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Alcance de la Garantía:</strong> TrackTec S.A.S.
                garantiza la operatividad técnica del software y la infraestructura digital. La garantía sobre la
                idoneidad técnica de la instalación mecánica o eléctrica y de los componentes físicos instalados es
                asumida directamente por el Técnico y/o el fabricante del dispositivo según los términos acordados entre
                las partes.
              </p>
              <div className="p-4 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs sm:text-sm space-y-2">
                <h3 className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Excepción Legal al Derecho de Retracto:
                </h3>
                <p>
                  De conformidad con el{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    numeral 1 del artículo 47 de la Ley 1480 de 2011
                  </strong>
                  , el Derecho de Retracto no es aplicable a contratos de prestación de servicios cuya ejecución material
                  haya comenzado con el consentimiento expreso del consumidor.
                </p>
                <p>
                  En consecuencia, una vez que el Técnico arribe a la ubicación y el Cliente autorice verbal o
                  digitalmente el inicio de los trabajos en el automotor, el derecho de retracto cesa de pleno derecho,
                  quedando el servicio sujeto a los procedimientos ordinarios de garantía.
                </p>
              </div>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <RotateCcw className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                7. Procedimiento de Reversión del Pago (Art. 51, Ley 1480 y Decreto 587 de 2016)
              </h2>
            </div>
            <p>
              Cuando las transacciones se realicen mediante mecanismos de comercio electrónico directo y pasarelas de
              pago integradas, el consumidor podrá solicitar la reversión en los eventos taxativos del Decreto 587 de
              2016 (fraude, operación no autorizada, servicio no prestado o defectuoso):
            </p>
            <div className="flat-readout-light dark:flat-readout-dark p-4 space-y-2 text-xs sm:text-sm">
              <ul className="list-disc list-inside space-y-1.5">
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Término de Notificación:</strong> El Cliente
                  debe presentar la queja formal dentro de los{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">cinco (5) días hábiles</strong> siguientes a la
                  fecha en que tuvo conocimiento del hecho, radicándola al correo{" "}
                  <a
                    href="mailto:contacto@tec-360.tech"
                    className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    contacto@tec-360.tech
                  </a>{" "}
                  y notificando al emisor de su instrumento de pago.
                </li>
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Término de Respuesta:</strong> La plataforma y
                  las entidades financieras coordinarán la reversión en un plazo máximo de{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">quince (15) días hábiles</strong>.
                </li>
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Sanción por Mala Fe:</strong> Se advierte
                  expresamente que el artículo 51 de la Ley 1480 faculta a la SIC a imponer{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">multas administrativas de hasta 50 SMLMV</strong>{" "}
                  a quienes soliciten reversiones de mala fe de servicios efectivamente prestados y conformes.
                </li>
              </ul>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                8. Cancelaciones, Penalidades y Suspensión de Cuentas
              </h2>
            </div>
            <p>A fin de salvaguardar el equilibrio económico y la seriedad operativa del marketplace:</p>
            <div className="overflow-x-auto border border-[#64748B]">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] font-mono text-[11px] uppercase tracking-[0.06em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                    <th scope="col" className="p-3">Causal de Infracción</th>
                    <th scope="col" className="p-3">Sujeto</th>
                    <th scope="col" className="p-3">Consecuencia Contractual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B]">
                  <tr>
                    <td className="p-3">Cancelación de servicio cuando el técnico ya se encuentra en ruta.</td>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Cliente</td>
                    <td className="p-3">Cobro del cargo logístico de desplazamiento a favor del instalador.</td>
                  </tr>
                  <tr>
                    <td className="p-3">Cancelaciones reiteradas o injustificadas tras haber aceptado solicitudes.</td>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Técnico</td>
                    <td className="p-3 border-l-[3px] border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Descuento de 15 puntos de reputación y suspensión por 24 horas.
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3">Adulteración de documentos, certificaciones técnicas o antecedentes.</td>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Técnico</td>
                    <td className="p-3 border-l-[3px] border-l-[#D91E36] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Expulsión definitiva y reporte penal a autoridades judiciales.
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3">Calificación promedio sostenida inferior al estándar mínimo de calidad.</td>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Técnico</td>
                    <td className="p-3 border-l-[3px] border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Inhabilitación temporal sujeta a reevaluación técnica.
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3">Uso abusivo de contracargos o solicitudes fraudulentas de reversión.</td>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Cliente</td>
                    <td className="p-3 border-l-[3px] border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Cancelación de cuenta y cobro de los perjuicios ocasionados.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                9. Propiedad Intelectual
              </h2>
            </div>
            <p>
              Todos los derechos de propiedad intelectual e industrial sobre la plataforma{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">KROVAL</strong> y el historial{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Tec360</strong> —incluyendo código fuente, código
              objeto, interfaces de usuario, arquitectura de bases de datos, algoritmos de emparejamiento, diseños,
              logotipos y signos distintivos (Clases 35 y 42 de Niza)— son de titularidad exclusiva de{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">TrackTec S.A.S.</strong> Queda estrictamente
              prohibida su reproducción, ingeniería inversa o explotación comercial no autorizada.
            </p>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <Gavel className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                10. Solución de Controversias, Ley Aplicable y Jurisdicción
              </h2>
            </div>
            <p>Estos Términos y Condiciones se rigen e interpretan conforme a las leyes de la República de Colombia.</p>
            <p>
              En caso de controversias derivadas del uso de la plataforma o de la intermediación telemática, las partes
              acuerdan agotar una etapa previa de arreglo directo y mediación formal a través del correo{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">contacto@tec-360.tech</strong> durante un término
              de quince (15) días hábiles.
            </p>
            <p className="text-xs sm:text-sm">
              De no llegarse a un acuerdo, las partes se someten de manera expresa a la jurisdicción ordinaria de los
              jueces de la República de Colombia y a las facultades administrativas de protección al consumidor de la
              Superintendencia de Industria y Comercio (SIC), fijando como domicilio contractual exclusivo la ciudad de{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Medellín, Antioquia</strong>.
            </p>
          </section>
        </div>

        <footer className="pt-8 border-t border-[#64748B] text-center text-xs text-[#334155] dark:text-[#CBD5E1] space-y-2">
          <p>© {new Date().getFullYear()} TrackTec S.A.S. — Todos los derechos reservados.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/privacidad"
              className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              Política de Privacidad
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              href="/eliminar-cuenta"
              className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              Eliminar Cuenta
            </Link>
            <span aria-hidden="true">·</span>
            <a
              href="mailto:contacto@tec-360.tech"
              className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              contacto@tec-360.tech
            </a>
          </div>
        </footer>
      </div>
    </main>
  )
}
