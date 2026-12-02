import { HeaderShape, LoadingPage, RowsShape } from "@/components/loading-shapes";

// Deputies: «← Employees», заголовок з дією «Assign deputy» і список призначень. Свій скелетон потрібен, бо перехід
// з «Employees» (той самий сегмент /staff) скелетон Employees не показує — сторінка інакше чекала б сервер порожньою.
export default function Loading() {
  return (
    <LoadingPage>
      <HeaderShape breadcrumb />
      <RowsShape rows={3} />
    </LoadingPage>
  );
}
