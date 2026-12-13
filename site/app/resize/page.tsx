import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { ResizeTool } from '@/components/tools/ResizeTool';

export const metadata = toolMetadata('resize');

export default function ResizePage() {
  return (
    <ToolPage slug="resize">
      <ResizeTool />
    </ToolPage>
  );
}
