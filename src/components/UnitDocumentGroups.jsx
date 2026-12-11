import { groupUnitDocuments } from '../lib/unitDocuments.js'
import './UnitDocumentGroups.css'

export default function UnitDocumentGroups({ application, documents, renderDocument }) {
  if (application?.application_type !== 'special_permit') return documents.map((document) => renderDocument(document))
  const { general, groups } = groupUnitDocuments(application.units || [], documents)
  return <>
    {general.map((document) => renderDocument(document))}
    <div className="unit-document-groups">
      {groups.map(({ unit, number, documents: entries }) => <section className="unit-document-card" key={unit.id} aria-label={`Unit ${number} documents`}>
        <header className="unit-document-heading"><h3>Unit {number}</h3><p><span>Plate: <strong>{unit.plate || 'Not supplied'}</strong></span><span>MV file: <strong>{unit.mv || 'Not supplied'}</strong></span></p></header>
        {entries.map((document) => renderDocument({ ...document, label: `${document.label} — unit ${number}` }, document.label))}
        {!entries.length && <p className="unit-document-empty">No unit documents supplied.</p>}
      </section>)}
    </div>
  </>
}
