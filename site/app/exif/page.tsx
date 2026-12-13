import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { ExifTool } from '@/components/tools/ExifTool';

export const metadata = toolMetadata('exif');

export default function ExifPage() {
  return (
    <ToolPage slug="exif">
      <ExifTool />
    </ToolPage>
  );
}
