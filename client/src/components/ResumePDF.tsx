import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';

// Standard ATS-friendly fonts
Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/helveticaneue/v70/1Ptsg8zYS_SKggPNyCg4QxlF.ttf' } // Just a fallback reference, @react-pdf uses standard Helvetica by default.
  ]
});

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 11,
    lineHeight: 1.5,
    color: '#111827',
  },
  header: {
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#d1d5db',
    paddingBottom: 10,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
    color: '#000000',
  },
  contact: {
    fontSize: 10,
    color: '#4b5563',
    marginBottom: 2,
  },
  section: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1f2937',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingBottom: 4,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  summaryText: {
    fontSize: 11,
    color: '#374151',
    textAlign: 'justify',
  },
  jobBlock: {
    marginBottom: 12,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  jobTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#111827',
  },
  companyName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#4b5563',
  },
  bulletPoint: {
    flexDirection: 'row',
    marginBottom: 3,
    paddingLeft: 10,
  },
  bullet: {
    width: 10,
    fontSize: 10,
  },
  bulletText: {
    flex: 1,
    fontSize: 11,
    color: '#374151',
  },
  skillsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skillItem: {
    fontSize: 11,
    color: '#374151',
  }
});

interface ResumePDFProps {
  data: any;
}

export default function ResumePDF({ data }: ResumePDFProps) {
  // We expect data to contain updatedSummary, experienceChanges, suggestedSkills
  // We'll also extract original structural data if available from data.originalResume
  
  const originalData = data.originalResume?.structuredData || {};
  
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>Professional Resume</Text>
          <Text style={styles.contact}>Optimized via AI Career Copilot</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Professional Summary</Text>
          <Text style={styles.summaryText}>{data.updatedSummary}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Experience</Text>
          {data.experienceChanges?.map((exp: any, i: number) => (
            <View key={i} style={styles.jobBlock}>
              <View style={styles.jobHeader}>
                <Text style={styles.jobTitle}>{exp.title}</Text>
                <Text style={styles.companyName}>{exp.company}</Text>
              </View>
              {exp.updatedResponsibilities?.map((resp: string, idx: number) => (
                <View key={idx} style={styles.bulletPoint}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{resp}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        {data.suggestedSkills && data.suggestedSkills.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Key Skills</Text>
            <View style={styles.skillsList}>
              <Text style={styles.skillItem}>{data.suggestedSkills.join(', ')}</Text>
            </View>
          </View>
        )}
        
        {/* Render remaining original sections like Education if they exist */}
        {originalData.education && originalData.education.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Education</Text>
            {originalData.education.map((edu: any, i: number) => (
              <View key={i} style={styles.jobBlock}>
                <View style={styles.jobHeader}>
                  <Text style={styles.jobTitle}>{edu.degree}</Text>
                </View>
                <Text style={styles.companyName}>{edu.institution} {edu.duration ? `| ${edu.duration}` : ''}</Text>
              </View>
            ))}
          </View>
        )}
        
      </Page>
    </Document>
  );
}
