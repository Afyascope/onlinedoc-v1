import { AmbientColor } from '@/components/decorations/ambient-color';
import DynamicZoneManager from '@/components/dynamic-zone/manager'
import { sanitizeProductDynamicZone } from '@/lib/strapi/sanitizeProduct';

export default function PageContent({ pageData, isHomepage = false }: { pageData: any; isHomepage?: boolean }) {
  const dynamicZone = sanitizeProductDynamicZone(pageData?.dynamic_zone);
  return (
    <main className="relative overflow-hidden w-full">
      <AmbientColor />
      {dynamicZone && (<DynamicZoneManager dynamicZone={dynamicZone} locale={pageData.locale} isHomepage={isHomepage} />)}
    </main>
  );
}
