import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { GenerateTool } from '@/components/tools/GenerateTool';

export const metadata = toolMetadata('generate');

export default function GeneratePage() {
  return (
    <ToolPage slug="generate">
      <GenerateTool />
    </ToolPage>
  );
}
