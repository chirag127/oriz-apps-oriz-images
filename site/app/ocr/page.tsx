import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { OcrTool } from '@/components/tools/OcrTool';

export const metadata = toolMetadata('ocr');

export default function OcrPage() {
  return (
    <ToolPage slug="ocr">
      <OcrTool />
    </ToolPage>
  );
}
