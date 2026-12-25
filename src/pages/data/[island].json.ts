import { ISLAS, datosIsla } from '../../lib/data';
export const getStaticPaths = () => ISLAS.map((i) => ({ params: { island: i.slug }, props: { nombre: i.nombre } }));
export const GET = ({ props }: { props: { nombre: string } }) => new Response(JSON.stringify(datosIsla(props.nombre)));
