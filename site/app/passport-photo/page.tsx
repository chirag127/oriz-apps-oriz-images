import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { PassportPhotoTool } from '@/components/tools/PassportPhotoTool';

export const metadata = toolMetadata('passport-photo');

export default function PassportPhotoPage() {
  return (
    <ToolPage slug="passport-photo">
      <PassportPhotoTool />
    </ToolPage>
  );
}
