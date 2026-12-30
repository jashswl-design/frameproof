/**
 * Formatted Project ID email builder for Directors.
 * Builds clean editable invite text and a mailto: draft with no pre-filled recipient.
 */
(function () {
  function buildMailtoHref(subject, body) {
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function buildProjectEmail({ project, director }) {
    const portalUrl = `${window.location.origin}${window.location.pathname}`;
    const subject = `[FrameProof] Review Project: ${project.name} (${project.id})`;
    const body = [
      `Hi , I'm ${director.name}`,
      `Your project is ready on FrameProof for Review. Here are the project details:`,
      ``,
      `Project ID: ${project.id}`,
      `Project Name: ${project.name}`,
      `Director: ${director.name}`,
      director.organization ? `Studio / Agency: ${director.organization}` : null,
      director.email ? `Contact Email: ${director.email}` : null,
      `Portal Link: ${portalUrl}`,
      ``,
      `Best,`,
      `${director.name}`,
    ]
      .filter((line) => line !== null)
      .join("\n");

    return {
      subject,
      body,
      mailtoHref: buildMailtoHref(subject, body),
      projectId: project.id,
      projectName: project.name,
    };
  }

  window.FPEmail = { buildProjectEmail, buildMailtoHref };
})();
