import ClientDetailPage from "@/components/ClientDetailPage";

export default function ClientPage(props) {
  return <ClientDetailPage clientId={props.params.id} />;
}
