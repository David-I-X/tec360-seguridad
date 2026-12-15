import type { Metadata } from "next"
import Link from "next/link"
import {
  Shield,
  Lock,
  MapPin,
  Server,
  Trash2,
  Building2,
  FileCheck,
  Globe2,
  AlertCircle,
  Clock,
  UserCheck,
  ArrowLeft,
  Smartphone,
  Globe,
} from "lucide-react"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = {
  title: "Política de Privacidad y Tratamiento de Datos Personales | KROVAL",
  description:
    "Política integral de tratamiento de datos personales de TrackTec S.A.S. para la plataforma KROVAL (antes Tec360 Seguridad). Cumplimiento Ley 1581 de 2012, Decreto 1377 de 2013 y directrices de Google Play Store.",
}

export default function PrivacidadPage() {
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
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Habeas Data &amp; Protección de Datos</span>
            </Badge>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
            Política de Privacidad y Tratamiento de Datos Personales
          </h1>
          <p className="text-[#334155] dark:text-[#CBD5E1] text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">TrackTec S.A.S.</strong> · Plataforma{" "}
            <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">KROVAL (antes Tec360 Seguridad)</strong>
            <br />
            En estricto cumplimiento de la Ley 1581 de 2012, Decreto 1377 de 2013 y normatividad concordante de la República de Colombia.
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
                1. Identificación del Responsable del Tratamiento
              </h2>
              <p>
                El Responsable del Tratamiento de sus datos personales es la sociedad comercial{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">TrackTec S.A.S.</strong>, persona jurídica
                constituida bajo las leyes de la República de Colombia (Ley 1258 de 2008), titular y operadora de la
                plataforma tecnológica{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">KROVAL (antes Tec360)</strong>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs sm:text-sm">
                <div className="flat-readout-light dark:flat-readout-dark p-3">
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Razón Social:</strong> TrackTec S.A.S.
                </div>
                <div className="flat-readout-light dark:flat-readout-dark p-3">
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Signo Distintivo / App:</strong> KROVAL (antes
                  Tec360 Seguridad)
                </div>
                <div className="flat-readout-light dark:flat-readout-dark p-3">
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Domicilio Principal:</strong> Medellín,
                  Antioquia, Colombia
                </div>
                <div className="flat-readout-light dark:flat-readout-dark p-3">
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Actividad Económica:</strong> CIIU 6209A
                  (Intermediación TIC)
                </div>
                <div className="flat-readout-light dark:flat-readout-dark p-3">
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Correo Oficial / PQR:</strong>{" "}
                  <a
                    href="mailto:contacto@tec-360.tech"
                    className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    contacto@tec-360.tech
                  </a>
                </div>
                <div className="flat-readout-light dark:flat-readout-dark p-3">
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Portal Web Oficial:</strong>{" "}
                  <a
                    href="https://tec-360.tech"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    https://tec-360.tech
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="space-y-6 text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <FileCheck className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                2. Marco Normativo y Principios Rectores
              </h2>
            </div>
            <p>
              El tratamiento de datos personales ejecutado por TrackTec S.A.S. se rige por la Constitución Política de
              Colombia (art. 15), la Ley Estatutaria 1581 de 2012, el Decreto Reglamentario 1377 de 2013 (compilado en
              el Decreto Único 1074 de 2015), la Circular Única de la Superintendencia de Industria y Comercio (SIC) y
              la Ley 2300 de 2023.
            </p>
            <p>
              Aplicamos rigurosamente los principios de{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                legalidad, finalidad, libertad, veracidad o calidad, transparencia, acceso y circulación restringida,
                seguridad y confidencialidad
              </strong>
              .
            </p>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                3. Matriz de Datos Personales Recopilados y Finalidades
              </h2>
            </div>
            <p>
              Recopilamos únicamente los datos necesarios y proporcionales para la operación del portal de contacto y la
              intermediación de servicios técnicos automotrices:
            </p>

            <div className="overflow-x-auto border border-[#64748B]">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] font-mono text-[11px] uppercase tracking-[0.06em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                    <th scope="col" className="p-3">Categoría de Titular</th>
                    <th scope="col" className="p-3">Datos Recopilados</th>
                    <th scope="col" className="p-3">Finalidad Explícita</th>
                    <th scope="col" className="p-3">Clasificación Legal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B]">
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Clientes</td>
                    <td className="p-3">Nombre, teléfono celular, correo electrónico.</td>
                    <td className="p-3">
                      Autenticación OTP (2FA), gestión de solicitudes, emisión de recibos y soporte.
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4]">
                      Dato Personal General
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Clientes</td>
                    <td className="p-3">Ubicación GPS, dirección del servicio.</td>
                    <td className="p-3">
                      Geolocalización para emparejamiento con técnicos cercanos y cálculo de rutas.
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4]">
                      Dato Privado / Localización
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Clientes</td>
                    <td className="p-3">Placa, modelo, marca y fotos del vehículo.</td>
                    <td className="p-3">
                      Identificación del automotor para instalación de dispositivos GPS/alarmas.
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4]">
                      Dato Privado / Patrimonial
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Técnicos</td>
                    <td className="p-3">Foto frontal y reverso de la Cédula de Ciudadanía, selfie/avatar.</td>
                    <td className="p-3">
                      Verificación de identidad, prevención de fraude y validación ante el consumidor.
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#E9A100]">
                      Dato Sensible / Biométrico
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Técnicos</td>
                    <td className="p-3">
                      Certificados de idoneidad técnica oficial, test de conocimiento y auditoría de antecedentes.
                    </td>
                    <td className="p-3">
                      Acreditación objetiva de idoneidad y estándares de seguridad comunitaria.
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4]">
                      Dato Personal General
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Técnicos</td>
                    <td className="p-3">Ubicación GPS en tiempo real durante servicios activos.</td>
                    <td className="p-3">
                      Telemetría de ruta para informar al cliente la hora estimada de arribo (ETA).
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#E9A100]">
                      Dato Sensible / Rastreo
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">Ambas Partes</td>
                    <td className="p-3">Auditoría fotográfica: antes, durante y después del trabajo.</td>
                    <td className="p-3">
                      Soporte probatorio de garantía, control de calidad y resolución de PQR/SIC.
                    </td>
                    <td className="p-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4]">
                      Dato Privado / Evidenciario
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="p-4 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs sm:text-sm flex gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong>Tratamiento de Datos Sensibles:</strong> El suministro de documentos de identidad con
                fotografía y datos biométricos es facultativo; no obstante, su omisión impedirá el alta y habilitación
                operativa del perfil técnico en el marketplace debido a las exigencias de seguridad comunitaria y del
                Estatuto del Consumidor (art. 53, Ley 1480).
              </p>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                4. Políticas Específicas de Ubicación y Rastreo GPS
              </h2>
            </div>
            <p>KROVAL (antes Tec360) utiliza geolocalización bajo estrictos parámetros funcionales:</p>
            <ul className="list-disc list-inside space-y-2">
              <li>
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Clientes:</strong> La app solicita coordenadas
                exclusivamente al cotizar o programar un servicio para ubicar el punto de atención.
              </li>
              <li>
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Técnicos (En ruta):</strong> La telemetría en
                tiempo real se activa <em>únicamente</em> cuando el técnico marca el servicio en estado &ldquo;En
                camino&rdquo; y cesa automáticamente al llegar al destino o finalizar el servicio. No realizamos rastreo
                pasivo fuera de servicios asignados.
              </li>
            </ul>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <Globe2 className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                5. Transmisión y Transferencia Internacional de Datos
              </h2>
            </div>
            <p>
              Para garantizar la disponibilidad continua, seguridad y escalabilidad de la infraestructura, TrackTec
              S.A.S. realiza transferencias y transmisiones de datos a proveedores internacionales de primer nivel
              ubicados en los Estados Unidos de América:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs sm:text-sm">
              <div className="p-4 flat-readout-light dark:flat-readout-dark">
                <div className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Oracle Cloud Infrastructure (OCI)</div>
                <div className="mt-1">
                  Alojamiento de servidores backend (FastAPI), bases de datos PostgreSQL/PostGIS y almacenamiento en la
                  nube.
                </div>
              </div>
              <div className="p-4 flat-readout-light dark:flat-readout-dark">
                <div className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Twilio Inc. (EE.UU.)</div>
                <div className="mt-1">
                  Transmisión de números telefónicos para el despacho seguro de códigos OTP de autenticación SMS.
                </div>
              </div>
              <div className="p-4 flat-readout-light dark:flat-readout-dark">
                <div className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Google LLC (Google Maps API)</div>
                <div className="mt-1">
                  Geocodificación inversa, cálculo de distancias y visualización de mapas en tiempo real.
                </div>
              </div>
              <div className="p-4 flat-readout-light dark:flat-readout-dark">
                <div className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">650 Industries Inc. (Expo EAS)</div>
                <div className="mt-1">
                  Entorno de compilación, empaquetamiento y entrega de actualizaciones para aplicaciones móviles.
                </div>
              </div>
            </div>
            <p className="text-xs pt-2">
              Al aceptar esta política, el titular otorga su autorización expresa e inequívoca para la transferencia
              internacional de sus datos conforme al Título VIII de la Ley 1581 de 2012.
            </p>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-3">
              <UserCheck className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                6. Derechos de los Titulares y Canales de Atención (Habeas Data)
              </h2>
            </div>
            <p>Como titular de los datos personales, usted tiene derecho a:</p>
            <ul className="list-disc list-inside space-y-1.5">
              <li>Conocer, actualizar y rectificar sus datos personales frente a TrackTec S.A.S.</li>
              <li>Solicitar prueba de la autorización otorgada.</li>
              <li>Ser informado sobre el uso que se ha dado a sus datos personales.</li>
              <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) por infracciones a la ley.</li>
              <li>
                Revocar la autorización o solicitar la supresión del dato cuando no medie un deber legal o contractual
                de permanencia.
              </li>
              <li>Acceder de forma gratuita a sus datos personales que hayan sido objeto de tratamiento.</li>
            </ul>

            <div className="flat-readout-light dark:flat-readout-dark p-4 space-y-2 text-xs sm:text-sm">
              <h3 className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Procedimiento para el Ejercicio de Derechos (Consultas y Reclamos):
              </h3>
              <p>
                Los titulares pueden enviar su solicitud a{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">contacto@tec-360.tech</strong>.
              </p>
              <ul className="list-disc list-inside space-y-1">
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Consultas:</strong> Serán atendidas en un
                  término máximo de diez (10) días hábiles contados a partir de la fecha de recibo.
                </li>
                <li>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Reclamos (Actualización, Supresión o Revocatoria):
                  </strong>{" "}
                  Serán atendidos en un término máximo de quince (15) días hábiles. Si el reclamo resulta incompleto, se
                  requerirá al interesado dentro de los cinco (5) días siguientes para que subsane.
                </li>
              </ul>
            </div>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <Trash2 className="w-5 h-5 text-[#D91E36] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                7. Supresión de Datos y Eliminación de Cuenta (Google Play Data Safety)
              </h2>
            </div>
            <p>
              En estricto cumplimiento de las políticas de Google Play Store y el principio de libertad de la Ley 1581,
              cualquier usuario puede solicitar en cualquier momento la eliminación definitiva de su cuenta:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs sm:text-sm">
              <div className="p-4 flat-readout-light dark:flat-readout-dark space-y-1">
                <div className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                  <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Desde la Aplicación Móvil</span>
                </div>
                <div>
                  Ingresa a <em>Ajustes &gt; Eliminar Cuenta</em> y confirma la acción destructiva inmediata.
                </div>
              </div>
              <div className="p-4 flat-readout-light dark:flat-readout-dark space-y-1">
                <div className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                  <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Desde el Portal Web Público</span>
                </div>
                <div>
                  Accede a nuestro formulario oficial en:{" "}
                  <Link
                    href="/eliminar-cuenta"
                    className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    https://tec-360.tech/eliminar-cuenta
                  </Link>
                </div>
              </div>
            </div>
            <p className="text-xs">
              Al procesar la eliminación, se procederá a la anonimización y borrado de números de teléfono, nombres,
              correos y fotos, conservando únicamente aquellos registros requeridos por obligaciones tributarias (DIAN) o
              resolución de controversias legales preexistentes.
            </p>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                8. Comunicaciones y Cumplimiento Ley 2300 de 2023 (&ldquo;Dejen de Fregar&rdquo;)
              </h2>
            </div>
            <p>TrackTec S.A.S. diferencia estrictamente los canales de comunicación:</p>
            <ul className="list-disc list-inside space-y-1.5">
              <li>
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Mensajes Transaccionales y de Seguridad:</strong>{" "}
                Códigos OTP, alertas de llegada de técnicos y estados de servicios activos operan las 24 horas por
                tratarse de la ejecución directa del contrato de intermediación.
              </li>
              <li>
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">Mensajes Comerciales o Publicitarios:</strong>{" "}
                Solo se enviarán previa autorización expresa y se limitarán estrictamente a los horarios hábiles
                autorizados por la ley (Lunes a Viernes de 7:00 a.m. a 7:00 p.m., y Sábados de 8:00 a.m. a 3:00 p.m.).
              </li>
            </ul>
          </section>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <Server className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                9. Medidas de Seguridad de la Información
              </h2>
            </div>
            <p>
              TrackTec S.A.S. implementa protocolos técnicos, humanos y administrativos de seguridad para prevenir la
              adulteración, pérdida, consulta, uso o acceso no autorizado a los datos personales:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs pt-2">
              <div className="p-2.5 flat-readout-light dark:flat-readout-dark text-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                Cifrado TLS 1.3 / HTTPS
              </div>
              <div className="p-2.5 flat-readout-light dark:flat-readout-dark text-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                Tokens JWT Seguros
              </div>
              <div className="p-2.5 flat-readout-light dark:flat-readout-dark text-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                Hashing Bcrypt
              </div>
              <div className="p-2.5 flat-readout-light dark:flat-readout-dark text-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                SecureStore en App Móvil
              </div>
              <div className="p-2.5 flat-readout-light dark:flat-readout-dark text-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                Rate Limiting Anti-DDoS
              </div>
              <div className="p-2.5 flat-readout-light dark:flat-readout-dark text-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                Aislamiento en Contenedores
              </div>
            </div>
          </section>
        </div>

        <footer className="pt-8 border-t border-[#64748B] text-center text-xs text-[#334155] dark:text-[#CBD5E1] space-y-2">
          <p>© {new Date().getFullYear()} TrackTec S.A.S. — Todos los derechos reservados.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/terminos"
              className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              Términos y Condiciones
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
