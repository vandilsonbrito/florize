import { CapacityIndicator } from '../../../components/capacity-indicator/capacity-indicator';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <>
      <CapacityIndicator occupied={0} total={10} />
      <CapacityIndicator occupied={7} total={10} />
      <CapacityIndicator occupied={10} total={10} />
    </>
  );
}

/** What the capture does not show: the most petals, and only the text above 12 vacancies. */
export function ExtraExample() {
  return (
    <>
      <CapacityIndicator occupied={5} total={12} />
      <CapacityIndicator occupied={18} total={30} />
    </>
  );
}
