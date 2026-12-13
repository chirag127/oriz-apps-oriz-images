import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { BackgroundRemoveTool } from '@/components/tools/BackgroundRemoveTool';

export const metadata = toolMetadata('background-remove');

export default function BackgroundRemovePage() {
  return (
    <ToolPage slug="background-remove">
      <BackgroundRemoveTool />
    </ToolPage>
  );
}
